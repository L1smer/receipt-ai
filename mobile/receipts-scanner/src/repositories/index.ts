import { addDatabaseChangeListener } from "expo-sqlite";

import { context, runMigrations } from "@/db/client";
import { seed } from "@/db/seed";

import { createReceiptRepository } from "./receiptRepository";
import { addSampleReceipts, removeSampleReceipts } from "./sampleData";
import { createSyncRepository } from "./syncRepository";
import { createUserRepository } from "./userRepository";

export { GUEST_USER_ID } from "@/db/seed";
export { insightRepository } from "./insightRepository";

export const receiptRepository = createReceiptRepository(context);
export const userRepository = createUserRepository(context);
export const syncRepository = createSyncRepository(context);

/** Development only. */
export const sampleData = {
  add: (userId: string) => addSampleReceipts(context, userId),
  remove: () => removeSampleReceipts(context),
};

/** Brings the database up to date. Nothing else may touch it before this resolves. */
export async function prepareDatabase(): Promise<void> {
  await runMigrations();
  seed(context);
}

/** Calls `listener` after any write to the database. Returns the unsubscribe. */
export function onDatabaseChange(listener: () => void): () => void {
  const subscription = addDatabaseChangeListener(listener);
  return () => subscription.remove();
}
