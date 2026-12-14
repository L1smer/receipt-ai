import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import { formatMoney, formatRounded } from "@/models/money";
import { describePeriod, monthRange, rangeOf, type Period } from "@/models/period";
import { insightRepository, receiptRepository, userRepository } from "@/repositories";

import { currentUserId, sync } from "./account";
import { describeBudget, findInsights, summarize, toRow } from "./dashboard";

const RECENT = 5;

function load(period: Period) {
  const now = new Date();
  const { currencyCode, monthlyBudgetMinor } = userRepository.get(currentUserId());
  const list = (filter: Parameters<typeof receiptRepository.listSaved>[1]) =>
    receiptRepository.listSaved(currentUserId(), filter);

  const range = rangeOf(period, now);
  const spending = summarize(list(range), currencyCode);
  const thisMonth = monthRange(now);
  const insight = insightRepository.areTipsOn(currentUserId())
    ? findInsights({
        now,
        thisMonth: list(thisMonth),
        lastMonth: list(monthRange(now, -1)),
        currencyCode,
        budgetMinor: monthlyBudgetMinor,
      }).find(({ id }) => !insightRepository.isDismissed(id))
    : undefined;
  const recent = list({ limit: RECENT });

  return {
    period,
    range,
    caption: describePeriod(period, now),
    total: formatMoney(spending.totalMinor, currencyCode),
    otherCurrencies: spending.otherCurrencies.map(({ currencyCode: code, totalMinor }) =>
      formatMoney(totalMinor, code),
    ),
    // A monthly budget says nothing about a day or a week.
    showBudget: period.kind === "month",
    budget:
      monthlyBudgetMinor === null
        ? null
        : describeBudget(spending.totalMinor, monthlyBudgetMinor, currencyCode),
    budgetMinor: monthlyBudgetMinor,
    categories: spending.categories.map((category) => ({
      ...category,
      amount: formatRounded(category.totalMinor, currencyCode),
    })),
    insight: insight && { ...insight, range: thisMonth },
    recent: recent.map((receipt) => toRow(receipt, now)),
    hasMore: receiptRepository.countSaved(currentUserId()) > recent.length,
    unfinished: receiptRepository.listUnfinished(currentUserId()),
  };
}

export function useDashboard() {
  const [data, setData] = useState(() => load({ kind: "month" }));
  const refresh = useCallback(() => setData(({ period }) => load(period)), []);

  // "Today" may be another day when the user comes back to the app.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  // Receipts from another phone, or its edits, arrive with a sync.
  useEffect(() => sync.onChange(refresh), [refresh]);

  return {
    ...data,
    isEmpty: data.recent.length === 0,
    refresh,
    showPeriod: (period: Period) => setData(load(period)),
    setBudget(minor: number | null) {
      userRepository.setMonthlyBudget(currentUserId(), minor);
      refresh();
    },
    dismissInsight() {
      if (data.insight) insightRepository.dismiss(data.insight.id);
      refresh();
    },
    /** Returns the id of a new, empty receipt to type in. */
    addByHand: () =>
      receiptRepository.createDraft({
        userId: currentUserId(),
        currencyCode: userRepository.get(currentUserId()).currencyCode,
        source: "manual",
      }),
  };
}
