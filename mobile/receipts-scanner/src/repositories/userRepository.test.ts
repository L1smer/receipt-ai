import { eq } from "drizzle-orm";

import {
  categories,
  lineItems,
  receiptImages,
  receipts,
  stores,
  syncOutbox,
  syncState,
  users as usersTable,
} from "@/db/schema";
import { categoryId } from "@/models/category";

import { createReceiptRepository } from "./receiptRepository";
import { createSyncRepository } from "./syncRepository";
import { createTestDb, GUEST_USER_ID } from "./testDb";
import { createUserRepository } from "./userRepository";

test("the guest starts with zlotys and no budget, and can set one", async () => {
  const users = createUserRepository(await createTestDb());
  expect(users.get(GUEST_USER_ID)).toMatchObject({
    id: GUEST_USER_ID,
    currencyCode: "PLN",
    monthlyBudgetMinor: null,
  });

  users.setMonthlyBudget(GUEST_USER_ID, 150000);
  expect(users.get(GUEST_USER_ID).monthlyBudgetMinor).toBe(150000);

  users.setMonthlyBudget(GUEST_USER_ID, null);
  expect(users.get(GUEST_USER_ID).monthlyBudgetMinor).toBeNull();
});

test("a second account on the phone starts empty, and signing in again keeps the settings", async () => {
  const context = await createTestDb();
  const users = createUserRepository(context);
  const maksym = { id: "user-1", email: "maksym@example.com", name: "Maksym" };
  users.setMonthlyBudget(GUEST_USER_ID, 150000);
  users.saveAccount(maksym, "phone");
  expect(users.get(maksym.id).monthlyBudgetMinor).toBe(150000);

  users.saveAccount({ id: "user-2", email: "arsenii@example.com", name: "Arsenii" }, "server");
  expect(users.get("user-2").monthlyBudgetMinor).toBeNull();

  users.setMonthlyBudget(maksym.id, 90000);
  users.saveAccount({ ...maksym, name: "Max" }, "server");
  expect(users.get(maksym.id).monthlyBudgetMinor).toBe(90000);
});

test("an email moves to the account that has it now", async () => {
  const users = createUserRepository(await createTestDb());
  users.saveAccount({ id: "old", email: "maksym@example.com", name: "Maksym" }, "server");
  users.saveAccount({ id: "new", email: "maksym@example.com", name: "Maksym" }, "server");
  expect(users.get("new").id).toBe("new");
});

test("a new name and currency wait for the sync, and starting the app does not undo them", async () => {
  const context = await createTestDb();
  const users = createUserRepository(context);
  const sync = createSyncRepository(context);
  const maksym = { id: "user-1", email: "maksym@example.com", name: "Maksym" };
  users.saveAccount(maksym, "server");

  const later = new Date("2026-12-09T09:00:00Z");
  context.now = () => later;
  const atNine = createUserRepository(context);
  atNine.setName(maksym.id, "Max");
  atNine.setCurrency(maksym.id, "EUR");
  // At each start the app saves the account again, with the name from the last log in.
  atNine.saveAccount(maksym, "server");

  expect(atNine.get(maksym.id)).toMatchObject({ name: "Max", currencyCode: "EUR" });
  expect(sync.changes(maksym.id).changes.settings).toMatchObject({
    name: "Max",
    default_currency: "EUR",
    // The newer time wins on the server.
    updated_at: later.toISOString(),
  });
});

test("erasing an account leaves nothing of it, and keeps the others", async () => {
  const context = await createTestDb();
  const { db } = context;
  const users = createUserRepository(context);
  const repository = createReceiptRepository(context);
  const sync = createSyncRepository(context);
  users.saveAccount({ id: "user-1", email: "maksym@example.com", name: "Maksym" }, "server");
  users.saveAccount({ id: "user-2", email: "arsenii@example.com", name: "Arsenii" }, "server");

  const save = (userId: string, storeName: string) => {
    const image = { path: `receipts/${userId}.jpg`, sha256: "abc", width: 1, height: 1 };
    const id = repository.createDraft({ userId, currencyCode: "PLN", source: "camera", image });
    const item = { id: `${id}-item`, rawName: "SER", name: "Ser", quantityMilli: 1000, unit: null };
    repository.save(id, {
      storeName,
      purchasedAt: "2026-12-08T18:42",
      currencyCode: "PLN",
      totalMinor: 399,
      categoryId: categoryId("groceries"),
      items: [
        { ...item, unitPriceMinor: 399, discountMinor: 0, totalMinor: 399, confidence: 1, checked: true },
      ],
    });
    return id;
  };
  save("user-1", "Apteka");
  save("user-1", "Lidl");
  repository.createDraft({ userId: "user-1", currencyCode: "PLN", source: "manual" });
  const kept = save("user-2", "Lidl");
  const own = { icon: "pets", color: "#fff", createdAt: "", updatedAt: "" };
  db.insert(categories).values({ id: "own", userId: "user-1", name: "Pets", ...own }).run();
  // The shop both accounts use remembers the category that goes.
  db.update(stores).set({ defaultCategoryId: "own" }).where(eq(stores.name, "Lidl")).run();
  for (const userId of ["user-1", "user-2"]) {
    sync.apply(userId, {
      change: 5,
      more: false,
      settings: null,
      receipts: [],
      deleted_receipts: [],
    });
  }

  users.erase("user-1");

  const ids = (rows: { id: string }[]) => rows.map(({ id }) => id);
  expect(ids(db.select().from(usersTable).all())).toEqual([GUEST_USER_ID, "user-2"]);
  expect(ids(db.select().from(receipts).all())).toEqual([kept]);
  expect(ids(db.select().from(lineItems).all())).toEqual([`${kept}-item`]);
  expect(db.select().from(receiptImages).all()).toHaveLength(1);
  expect(repository.photoPaths()).toEqual(["receipts/user-2.jpg"]);
  expect(db.select().from(stores).all()).toMatchObject([{ name: "Lidl", defaultCategoryId: null }]);
  expect(ids(db.select().from(categories).all())).not.toContain("own");
  expect(db.select().from(syncState).all().map(({ userId }) => userId)).toEqual(["user-2"]);
  expect(db.select().from(syncOutbox).all().map(({ userId }) => userId)).toEqual(["user-2"]);
});
