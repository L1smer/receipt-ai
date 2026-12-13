import type { ReceiptItem } from "@/models/receipt";

import { finishEdit, pinaSays, totalOf, uncheckedItems } from "./review";

const item = (overrides: Partial<ReceiptItem> = {}): ReceiptItem => ({
  id: "1",
  rawName: "Milk",
  name: "Milk",
  quantityMilli: 1000,
  unit: null,
  unitPriceMinor: null,
  discountMinor: 0,
  totalMinor: 500,
  confidence: 0.95,
  checked: false,
  ...overrides,
});

const receipt = (overrides: Partial<Parameters<typeof pinaSays>[0]> = {}) => ({
  source: "camera" as const,
  status: "needs_review" as const,
  items: [item()],
  totalMinor: 500,
  currencyCode: "PLN",
  durationMs: 1234,
  ...overrides,
});

test("a receipt that adds up is ready to save", () => {
  expect(pinaSays(receipt(), false)).toEqual({
    mood: "wink",
    text: "Got 1 item in 1.2 s, and it all adds up. Ready to save.",
  });
});

test("a badly read line is asked about, until the user confirms it", () => {
  const smudged = item({ name: "Olive oil", totalMinor: 890, confidence: 0.4 });
  const asking = receipt({ items: [item(), smudged], totalMinor: 1390 });
  expect(pinaSays(asking, false)).toEqual({
    mood: "thinking",
    text: "Got 2 items in 1.2 s. One price was smudged: is Olive oil 8.90?",
  });

  const confirmed = [item(), { ...smudged, checked: true }];
  expect(uncheckedItems(confirmed)).toEqual([]);
  expect(pinaSays({ ...asking, items: confirmed }, false)?.mood).toBe("wink");
});

test("a sum that does not match the total is pointed out", () => {
  expect(pinaSays(receipt({ totalMinor: 900 }), false)?.text).toBe(
    "The items add up to 5.00 zł, but the total says 9.00 zł. Can you check?",
  );
});

test("missing items, total and date are each mentioned", () => {
  expect(pinaSays(receipt({ items: [] }), false)?.mood).toBe("worried");
  expect(pinaSays(receipt({ totalMinor: null }), false)?.text).toContain("no total");
  expect(pinaSays(receipt(), true)?.text).toContain("no date");
  // Even when there is something more pressing to say.
  expect(pinaSays(receipt({ items: [] }), true)?.text).toContain("no date");
});

test("Pina stays out of manual entry and saved receipts", () => {
  expect(pinaSays(receipt({ source: "manual", items: [] }), false)).toBeNull();
  expect(pinaSays(receipt({ status: "saved" }), false)).toBeNull();
});

describe("saving", () => {
  const edit = (overrides = {}) => ({
    storeName: "Lidl",
    purchasedAt: "2026-12-08T10:00",
    currencyCode: "PLN",
    totalMinor: 4200,
    categoryId: "groceries",
    items: [item()],
    ...overrides,
  });

  test("drops lines that were left empty", () => {
    const empty = item({ name: " ", totalMinor: 0 });
    expect(finishEdit(edit({ items: [item(), empty] }), () => "new").items).toEqual([item()]);
  });

  test("gives a receipt without items one line, so its category is kept", () => {
    expect(finishEdit(edit({ items: [] }), () => "new").items).toMatchObject([
      { id: "new", name: "Lidl", totalMinor: 4200, checked: true },
    ]);
    expect(finishEdit(edit({ items: [], storeName: null }), () => "new").items[0].name).toBe("Purchase");
  });
});

test("without a printed total the items decide", () => {
  expect(totalOf({ totalMinor: null, items: [item(), item({ totalMinor: 250 })] })).toBe(750);
  expect(totalOf({ totalMinor: 100, items: [item()] })).toBe(100);
});
