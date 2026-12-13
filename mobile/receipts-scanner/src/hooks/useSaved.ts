import { useState } from "react";

import { categoryLabel } from "@/models/category";
import { formatMonth, fromLocalIso } from "@/models/date";
import { formatMoney } from "@/models/money";
import { receiptRepository } from "@/repositories";

import { currentUserId } from "./account";

/** The celebration after a receipt is saved. */
export function useSaved(id: string) {
  const [summary] = useState(() => {
    const receipt = receiptRepository.get(id);
    if (!receipt?.purchasedAt) return null;

    const { categoryId, currencyCode, purchasedAt } = receipt;
    const month = purchasedAt.slice(0, 7);
    const spent = receiptRepository.categoryTotal(currentUserId(), categoryId, month, currencyCode);
    const monthName = formatMonth(fromLocalIso(purchasedAt));
    const total = formatMoney(receipt.totalMinor ?? 0, currencyCode);
    const from = receipt.storeName ? ` from ${receipt.storeName}` : "";

    return {
      text: `${total}${from} is now in your ${monthName} spending.`,
      categoryCaption: `${categoryLabel(categoryId)} in ${monthName}`,
      categoryTotal: formatMoney(spent, currencyCode),
      receiptCount: String(receiptRepository.countSaved(currentUserId())),
    };
  });
  return summary;
}
