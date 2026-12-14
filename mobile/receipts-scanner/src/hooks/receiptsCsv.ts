import { categoryLabel } from "@/models/category";
import type { ExportedReceipt } from "@/models/receipt";

const header = [
  "Date",
  "Time",
  "Shop",
  "Category",
  "Receipt total",
  "Currency",
  "Item",
  "Quantity",
  "Unit",
  "Unit price",
  "Discount",
  "Item total",
];

/** A row for each item, with its receipt's details repeated. A receipt without items gets one row. */
export function receiptsToCsv(receipts: ExportedReceipt[]): string {
  const rows = receipts.flatMap((receipt) => {
    const [date, time] = receipt.purchasedAt.slice(0, "YYYY-MM-DDTHH:mm".length).split("T");
    const details = [
      date,
      time,
      receipt.storeName,
      categoryLabel(receipt.categoryId),
      amount(receipt.totalMinor),
      receipt.currencyCode,
    ];
    if (receipt.items.length === 0) return [[...details, "", "", "", "", "", ""]];
    return receipt.items.map((item) => [
      ...details,
      item.name,
      String(item.quantityMilli / 1000),
      item.unit,
      amount(item.unitPriceMinor),
      amount(item.discountMinor),
      amount(item.totalMinor),
    ]);
  });
  // Without the mark at the start, Excel garbles Polish and Cyrillic letters.
  return "﻿" + [header, ...rows].map((row) => row.map(cell).join(",") + "\r\n").join("");
}

/** 4620 as "46.20": a plain number, which a spreadsheet can add up. */
const amount = (minor: number | null) => (minor === null ? null : (minor / 100).toFixed(2));

function cell(value: string | null): string {
  if (value === null) return "";
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}
