import { and, count, desc, eq, gte, isNull, like, lt, min, ne, sql, sum } from "drizzle-orm";

import type { DbContext } from "@/db/context";
import { lineItems, parseRuns, receiptImages, receipts, stores } from "@/db/schema";
import { categoryId } from "@/models/category";
import type {
  ExportedReceipt,
  ParsedReceipt,
  ReceiptDetails,
  ReceiptEdit,
  ReceiptImage,
  ReceiptSource,
  ReceiptSummary,
  Script,
} from "@/models/receipt";

import { normalizeStoreName } from "./storeName";

/** How a photo was read, kept to compare engines later (ADR-005). */
export type ParseRun = {
  ocrModelId: string;
  parserModelId: string;
  script: Script;
  ocrText: string;
  confidence: number;
  durationMs: number;
};

/** Days are "YYYY-MM-DD", and `to` is the first day that is left out. */
export type ReceiptFilter = { from?: string; to?: string; categoryId?: string; limit?: number };

export type ReceiptRepository = ReturnType<typeof createReceiptRepository>;

export function createReceiptRepository({ db, newId, now }: DbContext) {
  type Tx = Pick<typeof db, "select" | "insert" | "update" | "delete">;

  const timestamp = () => now().toISOString();

  function findStore(tx: Tx, name: string) {
    return tx
      .select()
      .from(stores)
      .where(eq(stores.normalizedName, normalizeStoreName(name)))
      .get();
  }

  /** The user's spelling wins over what OCR read, and is used for the next receipt too. */
  function upsertStore(tx: Tx, name: string, defaultCategoryId: string): string {
    const existing = findStore(tx, name);
    if (existing) {
      tx.update(stores)
        .set({ name, defaultCategoryId, updatedAt: timestamp() })
        .where(eq(stores.id, existing.id))
        .run();
      return existing.id;
    }
    const id = newId();
    tx.insert(stores)
      .values({
        id,
        name,
        normalizedName: normalizeStoreName(name),
        defaultCategoryId,
        createdAt: timestamp(),
        updatedAt: timestamp(),
      })
      .run();
    return id;
  }

  function writeEdit(tx: Tx, id: string, edit: ReceiptEdit, status: "needs_review" | "saved") {
    const storeName = edit.storeName?.trim();
    tx.update(receipts)
      .set({
        storeId:
          storeName && normalizeStoreName(storeName)
            ? upsertStore(tx, storeName, edit.categoryId)
            : null,
        purchasedAt: edit.purchasedAt,
        currencyCode: edit.currencyCode,
        totalMinor: edit.totalMinor,
        status,
        updatedAt: timestamp(),
      })
      .where(eq(receipts.id, id))
      .run();

    tx.delete(lineItems).where(eq(lineItems.receiptId, id)).run();
    edit.items.forEach(({ checked, ...item }, position) => {
      tx.insert(lineItems)
        .values({
          ...item,
          receiptId: id,
          position,
          // One category per receipt for now, so every line carries the same one.
          categoryId: edit.categoryId,
          source: checked ? "user" : "parsed",
          createdAt: timestamp(),
          updatedAt: timestamp(),
        })
        .run();
    });
  }

  return {
    /** Stored before the photo is read, so a crash never loses it. Returns the new receipt's id. */
    createDraft(draft: {
      userId: string;
      currencyCode: string;
      source: ReceiptSource;
      image?: ReceiptImage;
    }): string {
      const id = newId();
      db.transaction((tx) => {
        tx.insert(receipts)
          .values({
            id,
            userId: draft.userId,
            currencyCode: draft.currencyCode,
            source: draft.source,
            // There is nothing to read when the user types the receipt in.
            status: draft.image ? "draft" : "needs_review",
            createdAt: timestamp(),
            updatedAt: timestamp(),
          })
          .run();
        if (draft.image) {
          tx.insert(receiptImages)
            .values({
              id: newId(),
              receiptId: id,
              pageNo: 1,
              localUri: draft.image.path,
              sha256: draft.image.sha256,
              widthPx: draft.image.width,
              heightPx: draft.image.height,
              capturedAt: timestamp(),
            })
            .run();
        }
      });
      return id;
    },

    markParsing(id: string): void {
      db.update(receipts)
        .set({ status: "parsing", updatedAt: timestamp() })
        .where(eq(receipts.id, id))
        .run();
    },

    /** A shop seen before brings the spelling and category the user chose for it. */
    knownStore(name: string): { name: string; categoryId: string | null } | null {
      const store = findStore(db, name);
      return store ? { name: store.name, categoryId: store.defaultCategoryId } : null;
    },

    saveParsed(id: string, parsed: ParsedReceipt, category: string, run: ParseRun): void {
      db.transaction((tx) => {
        const { currencyCode } = tx
          .select({ currencyCode: receipts.currencyCode })
          .from(receipts)
          .where(eq(receipts.id, id))
          .get()!;
        writeEdit(
          tx,
          id,
          {
            ...parsed,
            currencyCode: parsed.currencyCode ?? currencyCode,
            categoryId: category,
            items: parsed.items.map((item) => ({ ...item, id: newId(), checked: false })),
          },
          "needs_review",
        );
        tx.update(receipts).set({ script: run.script }).where(eq(receipts.id, id)).run();
        tx.insert(parseRuns)
          .values({
            id: newId(),
            receiptId: id,
            ocrModelId: run.ocrModelId,
            llmModelId: run.parserModelId,
            status: "ok",
            ocrText: run.ocrText,
            resultJson: JSON.stringify(parsed),
            confidence: run.confidence,
            durationMs: run.durationMs,
            isAccepted: false,
            createdAt: timestamp(),
          })
          .run();
      });
    },

    /** The photo could not be read. The user can still type the receipt in. */
    markUnreadable(id: string): void {
      db.update(receipts)
        .set({ status: "needs_review", updatedAt: timestamp() })
        .where(eq(receipts.id, id))
        .run();
    },

    get(id: string): ReceiptDetails | null {
      const row = db
        .select({ receipt: receipts, storeName: stores.name, storeCategory: stores.defaultCategoryId })
        .from(receipts)
        .leftJoin(stores, eq(receipts.storeId, stores.id))
        .where(eq(receipts.id, id))
        .get();
      if (!row) return null;

      const items = db
        .select()
        .from(lineItems)
        .where(eq(lineItems.receiptId, id))
        .orderBy(lineItems.position)
        .all();
      const image = db.select().from(receiptImages).where(eq(receiptImages.receiptId, id)).get();
      const run = db
        .select()
        .from(parseRuns)
        .where(eq(parseRuns.receiptId, id))
        .orderBy(desc(parseRuns.createdAt))
        .get();

      return {
        id,
        status: row.receipt.status,
        source: row.receipt.source,
        storeName: row.storeName,
        purchasedAt: row.receipt.purchasedAt,
        currencyCode: row.receipt.currencyCode,
        totalMinor: row.receipt.totalMinor,
        categoryId: items[0]?.categoryId ?? row.storeCategory ?? categoryId("other"),
        items: items.map((item) => ({
          id: item.id,
          rawName: item.rawName,
          name: item.name,
          quantityMilli: item.quantityMilli,
          unit: item.unit,
          unitPriceMinor: item.unitPriceMinor,
          discountMinor: item.discountMinor,
          totalMinor: item.totalMinor,
          confidence: item.confidence,
          checked: item.source === "user",
        })),
        imagePath: image?.localUri ?? null,
        durationMs: run?.durationMs ?? null,
      };
    },

    /** The user confirmed the receipt. */
    save(id: string, edit: ReceiptEdit): void {
      db.transaction((tx) => {
        writeEdit(tx, id, edit, "saved");
        tx.update(parseRuns).set({ isAccepted: true }).where(eq(parseRuns.receiptId, id)).run();
      });
    },

    /** Deletes a receipt for good, with its items and runs. */
    discard(id: string): void {
      db.delete(receipts).where(eq(receipts.id, id)).run();
    },

    /** Newest first. */
    listSaved(userId: string, filter: ReceiptFilter = {}): ReceiptSummary[] {
      const category = sql<string>`coalesce(min(${lineItems.categoryId}), ${categoryId("other")})`;
      const purchasedAt = sql<string>`coalesce(${receipts.purchasedAt}, ${receipts.createdAt})`;
      return db
        .select({
          id: receipts.id,
          storeName: stores.name,
          categoryId: category,
          itemCount: count(lineItems.id),
          purchasedAt,
          currencyCode: receipts.currencyCode,
          totalMinor: sql<number>`coalesce(${receipts.totalMinor}, 0)`,
        })
        .from(receipts)
        .leftJoin(stores, eq(receipts.storeId, stores.id))
        .leftJoin(lineItems, eq(lineItems.receiptId, receipts.id))
        .where(
          and(
            eq(receipts.userId, userId),
            eq(receipts.status, "saved"),
            isNull(receipts.deletedAt),
            // Dates are text that sorts by time, so days can be compared with them as they are.
            filter.from ? gte(purchasedAt, filter.from) : undefined,
            filter.to ? lt(purchasedAt, filter.to) : undefined,
          ),
        )
        .groupBy(receipts.id)
        .having(filter.categoryId ? eq(category, filter.categoryId) : undefined)
        .orderBy(desc(purchasedAt))
        .limit(filter.limit ?? -1)
        .all();
    },

    /** Every saved receipt with its items, newest first. */
    listForExport(userId: string): ExportedReceipt[] {
      const items = new Map<string, ExportedReceipt["items"]>();
      const rows = db
        .select({
          receiptId: lineItems.receiptId,
          name: lineItems.name,
          quantityMilli: lineItems.quantityMilli,
          unit: lineItems.unit,
          unitPriceMinor: lineItems.unitPriceMinor,
          discountMinor: lineItems.discountMinor,
          totalMinor: lineItems.totalMinor,
        })
        .from(lineItems)
        .innerJoin(receipts, eq(lineItems.receiptId, receipts.id))
        .where(eq(receipts.userId, userId))
        .orderBy(lineItems.position)
        .all();
      for (const { receiptId, ...item } of rows) {
        items.set(receiptId, [...(items.get(receiptId) ?? []), item]);
      }
      return this.listSaved(userId).map(({ itemCount: _, ...receipt }) => ({
        ...receipt,
        items: items.get(receipt.id) ?? [],
      }));
    },

    /** Receipts the user has not confirmed yet, for instance because the app was closed. */
    listUnfinished(userId: string): string[] {
      return db
        .select({ id: receipts.id })
        .from(receipts)
        .where(and(eq(receipts.userId, userId), ne(receipts.status, "saved")))
        .orderBy(desc(receipts.createdAt))
        .all()
        .map(({ id }) => id);
    },

    countSaved(userId: string): number {
      return db
        .select({ value: count() })
        .from(receipts)
        .where(and(eq(receipts.userId, userId), eq(receipts.status, "saved")))
        .get()!.value;
    },

    /** When the oldest saved receipt was added to the app, or null without receipts. */
    firstAddedAt(userId: string): string | null {
      return db
        .select({ value: min(receipts.createdAt) })
        .from(receipts)
        .where(and(eq(receipts.userId, userId), eq(receipts.status, "saved")))
        .get()!.value;
    },

    /** The photos of all receipts on this phone, whoever they belong to. */
    photoPaths(): string[] {
      return db
        .select({ path: receiptImages.localUri })
        .from(receiptImages)
        .all()
        .flatMap(({ path }) => path ?? []);
    },

    /** Spent on a category in a month ("2026-12"), in one currency. */
    categoryTotal(userId: string, category: string, month: string, currencyCode: string): number {
      const inCategory = db
        .selectDistinct({ id: lineItems.receiptId })
        .from(lineItems)
        .where(eq(lineItems.categoryId, category));
      const row = db
        .select({ value: sum(receipts.totalMinor).mapWith(Number) })
        .from(receipts)
        .where(
          and(
            eq(receipts.userId, userId),
            eq(receipts.status, "saved"),
            eq(receipts.currencyCode, currencyCode),
            like(receipts.purchasedAt, `${month}%`),
            sql`${receipts.id} in ${inCategory}`,
          ),
        )
        .get();
      return row?.value ?? 0;
    },
  };
}
