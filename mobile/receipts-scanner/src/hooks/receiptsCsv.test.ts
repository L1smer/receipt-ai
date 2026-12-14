import { categoryId } from "@/models/category";
import type { ExportedReceipt } from "@/models/receipt";

import { receiptsToCsv } from "./receiptsCsv";

const receipt = (changes: Partial<ExportedReceipt> = {}): ExportedReceipt => ({
  id: "1",
  storeName: "Żabka",
  categoryId: categoryId("groceries"),
  purchasedAt: "2026-12-08T18:42",
  currencyCode: "PLN",
  totalMinor: 1149,
  items: [],
  ...changes,
});
const rows = (receipts: ExportedReceipt[]) => receiptsToCsv(receipts).split("\r\n");

const titles =
  "﻿Date,Time,Shop,Category,Receipt total,Currency,Item,Quantity,Unit,Unit price,Discount,Item total";

test("each item is a row with its receipt's details", () => {
  const items = [
    { name: "Ser", quantityMilli: 812, unit: "kg", unitPriceMinor: 399, discountMinor: 0, totalMinor: 324 },
    { name: "Mleko", quantityMilli: 1000, unit: null, unitPriceMinor: null, discountMinor: 90, totalMinor: 825 },
  ];
  expect(rows([receipt({ items })])).toEqual([
    titles,
    "2026-12-08,18:42,Żabka,Groceries,11.49,PLN,Ser,0.812,kg,3.99,0.00,3.24",
    "2026-12-08,18:42,Żabka,Groceries,11.49,PLN,Mleko,1,,,0.90,8.25",
    "",
  ]);
});

test("a receipt without items or a shop still gets a row", () => {
  expect(rows([receipt({ storeName: null })])[1]).toBe(
    "2026-12-08,18:42,,Groceries,11.49,PLN,,,,,,",
  );
});

test("a receipt without a date uses the time it was added", () => {
  const [, row] = rows([receipt({ purchasedAt: "2026-12-08T18:00:00.000Z" })]);
  expect(row).toMatch(/^2026-12-08,18:00,Żabka/);
});

test("commas, quotes and line breaks in names do not break the rows", () => {
  expect(receiptsToCsv([receipt({ storeName: 'Bar "U Zosi", Wrocław\nRynek' })])).toContain(
    ',"Bar ""U Zosi"", Wrocław\nRynek",',
  );
});
