import { useCallback, useState } from "react";

import { categoryLabel } from "@/models/category";
import { receiptRepository } from "@/repositories";

import { currentUserId } from "./account";
import { groupByMonth } from "./dashboard";

export type ReceiptListFilter = { categoryId?: string; from?: string; to?: string };

export function useReceiptList({ categoryId, from, to }: ReceiptListFilter) {
  const load = useCallback(
    () =>
      groupByMonth(
        receiptRepository.listSaved(currentUserId(), { categoryId, from, to }),
        new Date(),
      ),
    [categoryId, from, to],
  );
  const [months, setMonths] = useState(load);

  return {
    title: categoryId ? categoryLabel(categoryId) : "Receipts",
    months,
    refresh: useCallback(() => setMonths(load()), [load]),
  };
}
