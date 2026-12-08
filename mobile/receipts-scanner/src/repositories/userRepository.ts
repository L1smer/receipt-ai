import { eq } from "drizzle-orm";

import type { DbContext } from "@/db/context";
import { users } from "@/db/schema";

export type UserRepository = ReturnType<typeof createUserRepository>;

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
  };
}
