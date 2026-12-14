import { and, asc, count, eq } from "drizzle-orm";

import type { DbContext } from "@/db/context";
import { lineItems, receipts, stores, syncOutbox, syncState, users } from "@/db/schema";
import {
  isLater,
  QUANTITY_MILLI_MAX,
  SYNCED_NAME_MAX_LENGTH,
  type DeletedReceipt,
  type SyncChanges,
  type SyncReceipt,
  type SyncResponse,
  type SyncSettings,
} from "@/models/sync";

import { normalizeStoreName } from "./storeName";

/** An outbox row, as it was when the changes were read. */
export type Sent = { entity: "receipt" | "settings"; entityId: string; changedAt: string };

export type SyncRepository = ReturnType<typeof createSyncRepository>;

/** The local side of sync: the changes to send, and the server's to apply. */
export function createSyncRepository({ db, newId, now }: DbContext) {
  type Tx = Pick<typeof db, "select" | "insert" | "update" | "delete">;

  // The server may write times differently (microseconds, an offset): store them as the app does.
  const iso = (time: string) => new Date(time).toISOString();

  const fitName = (name: string) => name.slice(0, SYNCED_NAME_MAX_LENGTH);

  function receiptToSync(tx: Tx, id: string): SyncReceipt | null {
    const row = tx
      .select({ receipt: receipts, storeName: stores.name })
      .from(receipts)
      .leftJoin(stores, eq(receipts.storeId, stores.id))
      .where(eq(receipts.id, id))
      .get();
    if (!row || row.receipt.status !== "saved") return null;
    const { receipt } = row;
    const items = tx
      .select()
      .from(lineItems)
      .where(eq(lineItems.receiptId, id))
      .orderBy(asc(lineItems.position))
      .all();
    return {
      id,
      store_name: row.storeName && fitName(row.storeName),
      purchased_at: receipt.purchasedAt,
      currency_code: receipt.currencyCode,
      total_minor: receipt.totalMinor,
      tax_minor: receipt.taxMinor,
      payment_method: receipt.paymentMethod,
      source: receipt.source,
      language: receipt.language,
      script: receipt.script,
      note: receipt.note,
      created_at: receipt.createdAt,
      updated_at: receipt.updatedAt,
      items: items.map((item) => ({
        id: item.id,
        position: item.position,
        raw_name: fitName(item.rawName),
        name: fitName(item.name),
        // More than that is a misreading, saved before the parser knew better.
        quantity_milli: item.quantityMilli > QUANTITY_MILLI_MAX ? 1000 : item.quantityMilli,
        unit: item.unit,
        unit_price_minor: item.unitPriceMinor,
        discount_minor: item.discountMinor,
        total_minor: item.totalMinor,
        category_id: item.categoryId,
        confidence: item.confidence,
        source: item.source,
      })),
    };
  }

  function isQueued(tx: Tx, entity: Sent["entity"], entityId: string): boolean {
    return !!tx
      .select({ id: syncOutbox.entityId })
      .from(syncOutbox)
      .where(and(eq(syncOutbox.entity, entity), eq(syncOutbox.entityId, entityId)))
      .get();
  }

  function unqueue(tx: Tx, entity: Sent["entity"], entityId: string) {
    tx.delete(syncOutbox)
      .where(and(eq(syncOutbox.entity, entity), eq(syncOutbox.entityId, entityId)))
      .run();
  }

  /** A shop seen before keeps the user's spelling and category on this phone. */
  function storeFor(tx: Tx, name: string | null, categoryId: string | null): string | null {
    const normalized = name ? normalizeStoreName(name) : "";
    if (!name || !normalized) return null;
    const existing = tx.select().from(stores).where(eq(stores.normalizedName, normalized)).get();
    if (existing) return existing.id;
    const id = newId();
    const timestamp = now().toISOString();
    tx.insert(stores)
      .values({
        id,
        name,
        normalizedName: normalized,
        defaultCategoryId: categoryId,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .run();
    return id;
  }

  function applySettings(tx: Tx, userId: string, settings: SyncSettings) {
    const local = tx.select().from(users).where(eq(users.id, userId)).get();
    if (!local) return;
    // Changed here after the server's copy: keep it, it goes out with the next sync.
    if (isQueued(tx, "settings", userId) && isLater(local.updatedAt, settings.updated_at)) return;
    tx.update(users)
      .set({
        displayName: settings.name,
        defaultCurrency: settings.default_currency,
        locale: settings.locale,
        monthlyBudgetMinor: settings.monthly_budget_minor,
        updatedAt: iso(settings.updated_at),
      })
      .where(eq(users.id, userId))
      .run();
    unqueue(tx, "settings", userId);
  }

  function applyReceipt(tx: Tx, userId: string, doc: SyncReceipt) {
    const local = tx.select().from(receipts).where(eq(receipts.id, doc.id)).get();
    if (local && local.userId !== userId) return;
    if (local && isQueued(tx, "receipt", doc.id) && isLater(local.updatedAt, doc.updated_at)) return;

    const fields = {
      storeId: storeFor(tx, doc.store_name, doc.items[0]?.category_id ?? null),
      purchasedAt: doc.purchased_at,
      currencyCode: doc.currency_code,
      totalMinor: doc.total_minor,
      taxMinor: doc.tax_minor,
      paymentMethod: doc.payment_method,
      status: "saved" as const,
      source: doc.source,
      language: doc.language,
      script: doc.script,
      note: doc.note,
      updatedAt: iso(doc.updated_at),
    };
    if (local) {
      tx.update(receipts).set(fields).where(eq(receipts.id, doc.id)).run();
    } else {
      tx.insert(receipts)
        .values({ id: doc.id, userId, createdAt: iso(doc.created_at), ...fields })
        .run();
    }

    tx.delete(lineItems).where(eq(lineItems.receiptId, doc.id)).run();
    for (const item of doc.items) {
      tx.insert(lineItems)
        .values({
          id: item.id,
          receiptId: doc.id,
          position: item.position,
          rawName: item.raw_name,
          name: item.name,
          quantityMilli: item.quantity_milli,
          unit: item.unit,
          unitPriceMinor: item.unit_price_minor,
          discountMinor: item.discount_minor,
          totalMinor: item.total_minor,
          categoryId: item.category_id,
          confidence: item.confidence,
          source: item.source,
          createdAt: fields.updatedAt,
          updatedAt: fields.updatedAt,
        })
        .run();
    }
    unqueue(tx, "receipt", doc.id);
  }

  function applyDelete(tx: Tx, userId: string, gone: DeletedReceipt) {
    const local = tx.select().from(receipts).where(eq(receipts.id, gone.id)).get();
    if (local && local.userId !== userId) return;
    if (local && isQueued(tx, "receipt", gone.id) && isLater(local.updatedAt, gone.deleted_at)) {
      return;
    }
    // Items, photo rows and reading runs go with it. The photo file stays until the app clears it.
    if (local) tx.delete(receipts).where(eq(receipts.id, gone.id)).run();
    unqueue(tx, "receipt", gone.id);
  }

  return {
    /** How many changes wait to go to the server. */
    pendingCount(userId: string): number {
      return db.select({ value: count() }).from(syncOutbox).where(eq(syncOutbox.userId, userId)).get()!
        .value;
    },

    /** The server's change number at the end of the last sync; 0 before the first. */
    cursor(userId: string): number {
      return db.select().from(syncState).where(eq(syncState.userId, userId)).get()?.serverChange ?? 0;
    },

    lastSyncedAt(userId: string): string | null {
      return db.select().from(syncState).where(eq(syncState.userId, userId)).get()?.lastSyncedAt ?? null;
    },

    /** Up to `limit` changed receipts, and the settings if they changed. */
    changes(userId: string, limit = 100): { changes: SyncChanges; sent: Sent[] } {
      const changes: SyncChanges = { settings: null, receipts: [], deleted_receipts: [] };
      const sent: Sent[] = [];
      db.transaction((tx) => {
        const queued = tx
          .select()
          .from(syncOutbox)
          .where(eq(syncOutbox.userId, userId))
          .orderBy(asc(syncOutbox.changedAt))
          .all();
        for (const row of queued) {
          if (changes.receipts.length + changes.deleted_receipts.length >= limit) break;
          if (row.entity === "settings") {
            const user = tx.select().from(users).where(eq(users.id, userId)).get();
            if (!user) continue;
            changes.settings = {
              name: user.displayName,
              default_currency: user.defaultCurrency,
              locale: user.locale,
              monthly_budget_minor: user.monthlyBudgetMinor,
              updated_at: user.updatedAt,
            };
          } else if (!tx.select({ id: receipts.id }).from(receipts).where(eq(receipts.id, row.entityId)).get()) {
            changes.deleted_receipts.push({ id: row.entityId, deleted_at: row.changedAt });
          } else {
            const receipt = receiptToSync(tx, row.entityId);
            // Drafts and receipts still being reviewed stay on the phone until they are saved.
            if (!receipt) {
              unqueue(tx, "receipt", row.entityId);
              continue;
            }
            changes.receipts.push(receipt);
          }
          sent.push({ entity: row.entity, entityId: row.entityId, changedAt: row.changedAt });
        }
      });
      return { changes, sent };
    },

    /** Applies the server's answer. Resolves to whether anything on the phone changed. */
    apply(userId: string, response: SyncResponse): boolean {
      const changed =
        response.settings !== null ||
        response.receipts.length > 0 ||
        response.deleted_receipts.length > 0;
      db.transaction((tx) => {
        if (response.settings) applySettings(tx, userId, response.settings);
        response.receipts.forEach((doc) => applyReceipt(tx, userId, doc));
        response.deleted_receipts.forEach((gone) => applyDelete(tx, userId, gone));
        const state = { serverChange: response.change, lastSyncedAt: now().toISOString() };
        tx.insert(syncState)
          .values({ userId, ...state })
          .onConflictDoUpdate({ target: syncState.userId, set: state })
          .run();
      });
      return changed;
    },

    /** The server has these now. A row that changed again since it was read stays queued. */
    acknowledge(sent: Sent[]): void {
      db.transaction((tx) => {
        for (const row of sent) {
          tx.delete(syncOutbox)
            .where(
              and(
                eq(syncOutbox.entity, row.entity),
                eq(syncOutbox.entityId, row.entityId),
                eq(syncOutbox.changedAt, row.changedAt),
              ),
            )
            .run();
        }
      });
    },
  };
}
