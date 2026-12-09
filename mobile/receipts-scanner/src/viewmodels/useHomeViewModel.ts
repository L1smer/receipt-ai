import { useCallback, useState } from "react";

import { categoryLabel } from "@/models/category";
import { formatDay, fromLocalIso } from "@/models/date";
import { formatMoney } from "@/models/money";
import { currentUser, receiptRepository } from "@/repositories";

const load = () => ({
  receipts: receiptRepository.listSaved(currentUser.id, 50).map((receipt) => ({
    id: receipt.id,
    title: receipt.storeName ?? "Unknown shop",
    subtitle: [
      categoryLabel(receipt.categoryId),
      receipt.itemCount === 1 ? "1 item" : `${receipt.itemCount} items`,
      formatDay(fromLocalIso(receipt.purchasedAt)),
    ].join(" · "),
    total: formatMoney(receipt.totalMinor, receipt.currencyCode),
  })),
  unfinished: receiptRepository.listUnfinished(currentUser.id),
});

/** A plain list of receipts. Phase 2 replaces it with the dashboard. */
export function useHomeViewModel() {
  const [data, setData] = useState(load);

  return {
    ...data,
    refresh: useCallback(() => setData(load()), []),
    /** Returns the id of a new, empty receipt to type in. */
    addByHand: () =>
      receiptRepository.createDraft({
        userId: currentUser.id,
        currencyCode: currentUser.currencyCode,
        source: "manual",
      }),
  };
}
