import type { ParsedReceipt } from "@/models/receipt";

import { guessCategory } from "./categorize";

const receipt = (storeName: string | null, ...items: string[]) =>
  ({ storeName, items: items.map((name) => ({ name })) }) as ParsedReceipt;

test.each([
  ["ZABKA", "groceries"],
  ["Biedronka", "groceries"],
  ["COFFEEOCEAN", "dining"],
  ["ТАВРІЯ ПЛЮС", "groceries"],
  ["ORLEN", "transport"],
  ["Some shop", "other"],
])("%s is %s", (store, category) => {
  expect(guessCategory(receipt(store))).toBe(category);
});

test("the items decide when the shop says nothing", () => {
  expect(guessCategory(receipt("OCEAN", "Cappuccino 180 ml"))).toBe("dining");
  expect(guessCategory(receipt(null))).toBe("other");
});

test("the shop wins over its items", () => {
  expect(guessCategory(receipt("Lidl", "Pizza margherita"))).toBe("groceries");
});
