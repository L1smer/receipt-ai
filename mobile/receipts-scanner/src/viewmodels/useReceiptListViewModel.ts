import { useCallback, useState } from "react";

import { categoryLabel } from "@/models/category";
import { currentUserId, receiptRepository } from "@/repositories";

import { groupByMonth } from "./dashboard";

export type ReceiptListFilter = { categoryId?: string; from?: string; to?: string };

export function useReceiptListViewModel({ categoryId, from, to }: ReceiptListFilter) {
  const load = useCallback(
    () =>
      groupByMonth(
        receiptRepository.listSaved(currentUserId, { categoryId, from, to }),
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
