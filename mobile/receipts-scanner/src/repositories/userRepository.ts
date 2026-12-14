import { and, eq, inArray, isNotNull, ne, notInArray } from "drizzle-orm";

import type { DbContext } from "@/db/context";
import { categories, receipts, stores, syncOutbox, users } from "@/db/schema";
import { GUEST_USER_ID } from "@/db/seed";
import type { Account } from "@/models/account";

export type UserRepository = ReturnType<typeof createUserRepository>;

/** Older than any change on the server, so its settings win the first sync. */
const LONG_AGO = new Date(0).toISOString();

export function createUserRepository({ db, now }: DbContext) {
  /** These sync. The newer `updatedAt` wins, so each change must move it. */
  function setSettings(
    id: string,
    settings: Partial<
      Pick<typeof users.$inferInsert, "displayName" | "defaultCurrency" | "monthlyBudgetMinor">
    >,
  ) {
    db.update(users)
      .set({ ...settings, updatedAt: now().toISOString() })
      .where(eq(users.id, id))
      .run();
  }

  return {
    get(id: string) {
      const user = db.select().from(users).where(eq(users.id, id)).get();
      if (!user) throw new Error(`There is no user ${id}.`);
      return {
        id,
        name: user.displayName,
        email: user.email,
        currencyCode: user.defaultCurrency,
        monthlyBudgetMinor: user.monthlyBudgetMinor,
        /** When the account first signed in on this phone. */
        createdAt: user.createdAt,
      };
    },

    /** Null removes the budget. */
    setMonthlyBudget: (id: string, monthlyBudgetMinor: number | null): void =>
      setSettings(id, { monthlyBudgetMinor }),

    /** The currency of new receipts, of the budget and of the dashboard. */
    setCurrency: (id: string, currencyCode: string): void =>
      setSettings(id, { defaultCurrency: currencyCode }),

    setName: (id: string, name: string): void => setSettings(id, { displayName: name }),

    /**
     * Keeps the signed-in account on this phone. The first account to sign in here takes over what
     * the guest made before: receipts, own categories and budget. `settingsFrom` says whose settings
     * win the first sync: the phone's after sign-up, the server's after logging in.
     */
    saveAccount(account: Account, settingsFrom: "phone" | "server"): void {
      const timestamp = now().toISOString();
      db.transaction((tx) => {
        // An account deleted and made again has a new id: the old row gives up the email.
        tx.update(users)
          .set({ email: null })
          .where(and(eq(users.email, account.email), ne(users.id, account.id)))
          .run();

        const existing = tx.select().from(users).where(eq(users.id, account.id)).get();
        if (existing) {
          // Signing in again, or just starting the app. The name may have changed here since, and
          // like the other settings it comes and goes with the sync.
          tx.update(users).set({ email: account.email }).where(eq(users.id, account.id)).run();
          return;
        }

        const guest = tx.select().from(users).where(eq(users.id, GUEST_USER_ID)).get();
        tx.insert(users)
          .values({
            id: account.id,
            email: account.email,
            displayName: account.name,
            defaultCurrency: guest?.defaultCurrency ?? "PLN",
            locale: guest?.locale ?? "en",
            monthlyBudgetMinor: guest?.monthlyBudgetMinor ?? null,
            createdAt: timestamp,
            updatedAt: settingsFrom === "phone" ? timestamp : LONG_AGO,
          })
          .run();
        if (settingsFrom === "phone") {
          tx.insert(syncOutbox)
            .values({ entity: "settings", entityId: account.id, userId: account.id, changedAt: timestamp })
            .onConflictDoNothing()
            .run();
        }

        // The guest's things move over (the triggers queue the receipts for the server), so a
        // second account on this phone starts empty.
        tx.update(receipts).set({ userId: account.id }).where(eq(receipts.userId, GUEST_USER_ID)).run();
        tx.update(categories)
          .set({ userId: account.id })
          .where(eq(categories.userId, GUEST_USER_ID))
          .run();
        tx.update(users).set({ monthlyBudgetMinor: null }).where(eq(users.id, GUEST_USER_ID)).run();
      });
    },

    /** Removes the account and all its data from this phone. The photo files are not in here. */
    erase(id: string): void {
      db.transaction((tx) => {
        // Items, photo rows, reading runs and the sync state go with their parents.
        tx.delete(receipts).where(eq(receipts.userId, id)).run();
        // After the receipts: deleting them queues the deletes for the server.
        tx.delete(syncOutbox).where(eq(syncOutbox.userId, id)).run();
        // Shops are shared by the accounts on this phone, but these are in nobody's receipts now.
        const visited = tx
          .select({ id: receipts.storeId })
          .from(receipts)
          .where(isNotNull(receipts.storeId));
        tx.delete(stores).where(notInArray(stores.id, visited)).run();
        const ownCategories = tx
          .select({ id: categories.id })
          .from(categories)
          .where(eq(categories.userId, id));
        tx.update(stores)
          .set({ defaultCategoryId: null })
          .where(inArray(stores.defaultCategoryId, ownCategories))
          .run();
        tx.delete(categories).where(eq(categories.userId, id)).run();
        tx.delete(users).where(eq(users.id, id)).run();
      });
    },
  };
}
