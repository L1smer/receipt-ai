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
