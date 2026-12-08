import { createReceiptRepository } from "./receiptRepository";
import { addSampleReceipts, removeSampleReceipts } from "./sampleData";
import { createTestDb, GUEST_USER_ID } from "./testDb";

test("sample receipts come and go without touching real ones", async () => {
  const context = await createTestDb();
  const repository = createReceiptRepository(context);
  const real = repository.createDraft({ userId: GUEST_USER_ID, currencyCode: "PLN", source: "manual" });

  addSampleReceipts(context, GUEST_USER_ID);
  const count = repository.countSaved(GUEST_USER_ID);
  expect(count).toBeGreaterThan(10);
  const newest = repository.listSaved(GUEST_USER_ID, { limit: 1 })[0].purchasedAt;
  expect(new Date(newest) <= context.now()).toBe(true);

  addSampleReceipts(context, GUEST_USER_ID);
  expect(repository.countSaved(GUEST_USER_ID)).toBe(count);

  removeSampleReceipts(context);
  expect(repository.countSaved(GUEST_USER_ID)).toBe(0);
  expect(repository.get(real)).not.toBeNull();
});
