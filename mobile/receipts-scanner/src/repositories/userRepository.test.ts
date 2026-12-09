import { createTestDb, GUEST_USER_ID } from "./testDb";
import { createUserRepository } from "./userRepository";

test("the guest starts with zlotys and no budget, and can set one", async () => {
  const users = createUserRepository(await createTestDb());
  expect(users.get(GUEST_USER_ID)).toEqual({
    id: GUEST_USER_ID,
    currencyCode: "PLN",
    monthlyBudgetMinor: null,
  });

  users.setMonthlyBudget(GUEST_USER_ID, 150000);
  expect(users.get(GUEST_USER_ID).monthlyBudgetMinor).toBe(150000);

  users.setMonthlyBudget(GUEST_USER_ID, null);
  expect(users.get(GUEST_USER_ID).monthlyBudgetMinor).toBeNull();
});
