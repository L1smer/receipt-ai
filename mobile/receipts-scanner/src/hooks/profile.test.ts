import { countMonths, describeMonth, isDeleteConfirmed } from "./profile";

test("a month of another year says which year", () => {
  const now = new Date(2026, 11, 14);
  expect(describeMonth(new Date(2026, 9, 3), now)).toBe("Oct");
  expect(describeMonth(new Date(2025, 9, 3), now)).toBe("Oct 2025");
});

test("counts the months that have receipts", () => {
  const at = (purchasedAt: string) => ({ purchasedAt });
  expect(countMonths([])).toBe(0);
  expect(
    countMonths([at("2026-12-08T18:42"), at("2026-12-01T09:00"), at("2025-12-01T09:00")]),
  ).toBe(2);
});

test("only the whole word confirms deleting the account", () => {
  expect(isDeleteConfirmed(" delete ")).toBe(true);
  expect(isDeleteConfirmed("")).toBe(false);
  expect(isDeleteConfirmed("DELET")).toBe(false);
});
