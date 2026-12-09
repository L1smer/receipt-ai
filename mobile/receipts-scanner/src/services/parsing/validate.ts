import type { ParsedItem, ParsedReceipt } from "@/models/receipt";

export type ReceiptIssue = "no_items" | "missing_total" | "missing_date" | "items_do_not_add_up";

/**
 * Below this the reading of a line is shown to the user for a check. Lines read correctly on our real
 * receipts are all above 0.85.
 */
export const REVIEW_CONFIDENCE = 0.8;

export const sumItems = (items: Pick<ParsedItem, "totalMinor">[]) =>
  items.reduce((sum, item) => sum + item.totalMinor, 0);

export function findIssues(receipt: ParsedReceipt): ReceiptIssue[] {
  const issues: ReceiptIssue[] = [];
  if (receipt.items.length === 0) issues.push("no_items");
  if (receipt.totalMinor === null) issues.push("missing_total");
  else if (receipt.items.length > 0 && sumItems(receipt.items) !== receipt.totalMinor) {
    issues.push("items_do_not_add_up");
  }
  if (receipt.purchasedAt === null) issues.push("missing_date");
  return issues;
}

/** True for a line that was read badly, or whose own arithmetic does not work out. */
export function itemNeedsReview(item: ParsedItem): boolean {
  if (item.confidence !== null && item.confidence < REVIEW_CONFIDENCE) return true;
  if (item.totalMinor < 0) return true;
  if (item.unitPriceMinor === null) return false;
  const expected = Math.round((item.unitPriceMinor * item.quantityMilli) / 1000);
  // Shops round weighed goods differently, so one minor unit of difference is fine.
  return Math.abs(expected - (item.totalMinor + item.discountMinor)) > 1;
}
