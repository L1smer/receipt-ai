import { and, eq, ne } from "drizzle-orm";

import type { DbContext } from "@/db/context";
import { categories, receipts, syncOutbox, users } from "@/db/schema";
import { GUEST_USER_ID } from "@/db/seed";
import type { Account } from "@/models/account";

export type UserRepository = ReturnType<typeof createUserRepository>;

/** Older than any change on the server, so its settings win the first sync. */
const LONG_AGO = new Date(0).toISOString();

export function createUserRepository({ db, now }: DbContext) {
  return {
    get(id: string) {
      const user = db.select().from(users).where(eq(users.id, id)).get();
      if (!user) throw new Error(`There is no user ${id}.`);
      return {
        id,
        currencyCode: user.defaultCurrency,
        monthlyBudgetMinor: user.monthlyBudgetMinor,
      };
    },

    /** Null removes the budget. */
    setMonthlyBudget(id: string, monthlyBudgetMinor: number | null): void {
      db.update(users)
        .set({ monthlyBudgetMinor, updatedAt: now().toISOString() })
        .where(eq(users.id, id))
        .run();
    },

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
          // Signing in again. The settings' time stays, so the newer settings still win.
          tx.update(users)
            .set({ email: account.email, displayName: account.name })
            .where(eq(users.id, account.id))
            .run();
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
  };
}
