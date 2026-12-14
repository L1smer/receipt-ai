import type { DbContext } from "@/db/context";
import { lineItems, stores, syncOutbox } from "@/db/schema";
import { categoryId } from "@/models/category";
import type { SyncReceipt, SyncResponse } from "@/models/sync";

import { createReceiptRepository } from "./receiptRepository";
import { createSyncRepository } from "./syncRepository";
import { createTestDb, GUEST_USER_ID } from "./testDb";
import { createUserRepository } from "./userRepository";

const groceries = categoryId("groceries");
const maksym = { id: "user-1", email: "maksym@example.com", name: "Maksym" };

let context: DbContext;
const repos = () => ({
  receipts: createReceiptRepository(context),
  users: createUserRepository(context),
  sync: createSyncRepository(context),
});

beforeEach(async () => {
  context = await createTestDb();
});

/** A receipt the user saved on this phone. */
function saveReceipt(userId = maksym.id, total = 1149): string {
  const { receipts } = repos();
  const id = receipts.createDraft({ userId, currencyCode: "PLN", source: "manual" });
  receipts.save(id, {
    storeName: "Żabka",
    purchasedAt: "2026-12-08T18:42",
    currencyCode: "PLN",
    totalMinor: total,
    categoryId: groceries,
    items: [
      {
        id: `${id}-item`,
        rawName: "SER TOP",
        name: "Ser",
        quantityMilli: 1000,
        unit: "szt",
        unitPriceMinor: total,
        discountMinor: 0,
        totalMinor: total,
        confidence: 0.9,
        checked: true,
      },
    ],
  });
  return id;
}

const fromServer = (doc: Partial<SyncReceipt> & { id: string }): SyncReceipt => ({
  store_name: "Biedronka",
  purchased_at: "2026-12-10T09:15",
  currency_code: "PLN",
  total_minor: 2500,
  tax_minor: null,
  payment_method: null,
  source: "camera",
  language: null,
  script: "latin",
  note: null,
  created_at: "2026-12-10T09:20:00Z",
  updated_at: "2026-12-10T09:30:00.123456Z",
  items: [
    {
      id: `${doc.id}-item`,
      position: 0,
      raw_name: "CHLEB",
      name: "Chleb",
      quantity_milli: 1000,
      unit: null,
      unit_price_minor: 2500,
      discount_minor: 0,
      total_minor: 2500,
      category_id: groceries,
      confidence: null,
      source: "parsed",
    },
  ],
  ...doc,
});

const answer = (changes: Partial<SyncResponse> = {}): SyncResponse => ({
  change: 42,
  more: false,
  settings: null,
  receipts: [],
  deleted_receipts: [],
  ...changes,
});

const outbox = () => context.db.select().from(syncOutbox).all();

describe("sending", () => {
  beforeEach(() => repos().users.saveAccount(maksym, "server"));

  test("a saved receipt goes out with its shop and items", () => {
    const id = saveReceipt();
    const { changes, sent } = repos().sync.changes(maksym.id);

    expect(changes.receipts).toHaveLength(1);
    expect(changes.receipts[0]).toMatchObject({
      id,
      store_name: "Żabka",
      total_minor: 1149,
      items: [{ id: `${id}-item`, name: "Ser", category_id: groceries, source: "user" }],
    });
    expect(sent).toEqual([{ entity: "receipt", entityId: id, changedAt: expect.any(String) }]);
  });

  test("values the server would refuse are cut to fit, or they would stop every later sync", () => {
    const id = saveReceipt();
    context.db
      .update(lineItems)
      .set({ rawName: "R".repeat(223), name: "N".repeat(223), quantityMilli: 5_901_234_567_890_000 })
      .run();
    context.db.update(stores).set({ name: "S".repeat(223) }).run();

    const [receipt] = repos().sync.changes(maksym.id).changes.receipts;
    expect(receipt).toMatchObject({ id, store_name: "S".repeat(200) });
    expect(receipt.items).toMatchObject([
      { raw_name: "R".repeat(200), name: "N".repeat(200), quantity_milli: 1000 },
    ]);
  });

  test("drafts stay on the phone", () => {
    const { receipts, sync } = repos();
    receipts.createDraft({ userId: maksym.id, currencyCode: "PLN", source: "manual" });
    expect(sync.pendingCount(maksym.id)).toBe(1);

    expect(sync.changes(maksym.id).changes.receipts).toEqual([]);
    // Dropped from the queue: saving the receipt queues it again.
    expect(sync.pendingCount(maksym.id)).toBe(0);
  });

  test("a deleted receipt goes out as a delete", () => {
    const id = saveReceipt();
    repos().receipts.discard(id);
    expect(repos().sync.changes(maksym.id).changes.deleted_receipts).toEqual([
      { id, deleted_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/) },
    ]);
  });

  test("acknowledged changes leave the queue, unless they changed again meanwhile", () => {
    const { sync } = repos();
    saveReceipt();
    const { sent } = sync.changes(maksym.id);
    sync.acknowledge(sent);
    expect(outbox()).toEqual([]);

    const id = saveReceipt();
    const first = sync.changes(maksym.id).sent;
    context.db.update(syncOutbox).set({ changedAt: "2099-01-01T00:00:00.000Z" }).run();
    sync.acknowledge(first);
    expect(outbox().map((row) => row.entityId)).toEqual([id]);
  });

  test("a budget change goes out with the settings", () => {
    const { users, sync } = repos();
    users.setMonthlyBudget(maksym.id, 90000);
    expect(sync.changes(maksym.id).changes.settings).toMatchObject({
      name: "Maksym",
      default_currency: "PLN",
      monthly_budget_minor: 90000,
    });
  });

  test("the guest's changes are never sent", () => {
    const { users, sync } = repos();
    users.setMonthlyBudget(GUEST_USER_ID, 90000);
    expect(sync.pendingCount(GUEST_USER_ID)).toBe(0);
    expect(sync.changes(maksym.id).changes.settings).toBeNull();
  });
});

describe("signing in", () => {
  test("after sign-up the guest's receipts and settings go to the server", () => {
    const { users, sync } = repos();
    const id = saveReceipt(GUEST_USER_ID);
    users.setMonthlyBudget(GUEST_USER_ID, 150000);

    users.saveAccount(maksym, "phone");

    const { changes } = sync.changes(maksym.id);
    expect(changes.receipts.map((receipt) => receipt.id)).toEqual([id]);
    expect(changes.settings).toMatchObject({ monthly_budget_minor: 150000 });
  });

  test("after logging in, the server's settings win the first sync", () => {
    const { users, sync } = repos();
    users.setMonthlyBudget(GUEST_USER_ID, 150000);
    users.saveAccount(maksym, "server");
    expect(sync.changes(maksym.id).changes.settings).toBeNull();

    sync.apply(maksym.id, answer({
      settings: {
        name: "Maksym",
        default_currency: "EUR",
        locale: "en",
        monthly_budget_minor: null,
        updated_at: "2026-12-01T00:00:00Z",
      },
    }));
    expect(users.get(maksym.id)).toMatchObject({
      id: maksym.id,
      currencyCode: "EUR",
      monthlyBudgetMinor: null,
    });
  });
});

describe("applying the server's changes", () => {
  beforeEach(() => repos().users.saveAccount(maksym, "server"));

  test("a receipt from another phone appears, with its shop, and is not sent back", () => {
    const { receipts, sync } = repos();
    expect(sync.apply(maksym.id, answer({ receipts: [fromServer({ id: "r-1" })] }))).toBe(true);

    expect(receipts.get("r-1")).toMatchObject({
      status: "saved",
      storeName: "Biedronka",
      totalMinor: 2500,
      categoryId: groceries,
      imagePath: null,
      items: [{ id: "r-1-item", name: "Chleb", totalMinor: 2500 }],
    });
    expect(receipts.listSaved(maksym.id).map((receipt) => receipt.id)).toEqual(["r-1"]);
    expect(outbox()).toEqual([]);
    expect(sync.cursor(maksym.id)).toBe(42);
    expect(sync.lastSyncedAt(maksym.id)).not.toBeNull();
  });

  test("a newer copy replaces the receipt and its items", () => {
    const { receipts, sync } = repos();
    sync.apply(maksym.id, answer({ receipts: [fromServer({ id: "r-1" })] }));
    const edited = fromServer({ id: "r-1", total_minor: 900, updated_at: "2026-12-11T00:00:00Z" });
    edited.items = [{ ...edited.items[0], id: "other-item", name: "Bułka", total_minor: 900 }];
    sync.apply(maksym.id, answer({ receipts: [edited] }));

    expect(receipts.get("r-1")).toMatchObject({ totalMinor: 900, items: [{ name: "Bułka" }] });
  });

  test("a change made here after the server's copy is kept, and still goes out", () => {
    const { receipts, sync } = repos();
    const id = saveReceipt(maksym.id, 1149);
    // The server's copy is older than this phone's save.
    sync.apply(maksym.id, answer({ receipts: [fromServer({ id, updated_at: "2000-01-01T00:00:00Z" })] }));

    expect(receipts.get(id)!.totalMinor).toBe(1149);
    expect(sync.pendingCount(maksym.id)).toBe(1);
  });

  test("a delete from another phone removes the receipt", () => {
    const { receipts, sync } = repos();
    sync.apply(maksym.id, answer({ receipts: [fromServer({ id: "r-1" })] }));
    sync.apply(maksym.id, answer({ deleted_receipts: [{ id: "r-1", deleted_at: "2026-12-12T00:00:00Z" }] }));

    expect(receipts.get("r-1")).toBeNull();
    expect(outbox()).toEqual([]);
  });

  test("an answer with nothing new changes nothing", () => {
    expect(repos().sync.apply(maksym.id, answer())).toBe(false);
  });
});
