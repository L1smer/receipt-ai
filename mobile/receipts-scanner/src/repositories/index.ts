import { context, runMigrations } from "@/db/client";
import { GUEST_USER_ID, seed } from "@/db/seed";

import { createReceiptRepository } from "./receiptRepository";
import { addSampleReceipts, removeSampleReceipts } from "./sampleData";
import { createUserRepository } from "./userRepository";

export { insightRepository } from "./insightRepository";

export const receiptRepository = createReceiptRepository(context);
export const userRepository = createUserRepository(context);

/** Phase 3 replaces this with the signed-in user. */
export const currentUserId = GUEST_USER_ID;

/** Development only. */
export const sampleData = {
  add: () => addSampleReceipts(context, currentUserId),
  remove: () => removeSampleReceipts(context),
};

/** Brings the database up to date. Nothing else may touch it before this resolves. */
export async function prepareDatabase(): Promise<void> {
  await runMigrations();
  seed(context);
}
