import { context, runMigrations } from "@/db/client";
import { GUEST_USER_ID, seed } from "@/db/seed";

import { createReceiptRepository } from "./receiptRepository";

export const receiptRepository = createReceiptRepository(context);

/** Phase 3 replaces this with the signed-in user. */
export const currentUser = { id: GUEST_USER_ID, currencyCode: "PLN" };

/** Brings the database up to date. Nothing else may touch it before this resolves. */
export async function prepareDatabase(): Promise<void> {
  await runMigrations();
  seed(context);
}
