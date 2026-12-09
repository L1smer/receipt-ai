import { categoryColor, categoryId, categoryLabel } from "@/models/category";
import { formatDay, formatMonth, fromLocalIso } from "@/models/date";
import { formatMoney, formatRounded } from "@/models/money";
import { addDays, monthStart } from "@/models/period";
import type { PinaMessage } from "@/models/pina";
import type { ReceiptSummary } from "@/models/receipt";

export type CategorySpending = { id: string; label: string; color: string; totalMinor: number };

export type Spending = {
  totalMinor: number;
  /** Largest first, with "Other" always at the end. */
  categories: CategorySpending[];
  /** Money in other currencies cannot be added to the total, but must not disappear either. */
  otherCurrencies: { currencyCode: string; totalMinor: number }[];
};

export function summarize(receipts: ReceiptSummary[], currencyCode: string): Spending {
  const byCategory = new Map<string, number>();
  const byCurrency = new Map<string, number>();
  const add = (map: Map<string, number>, key: string, value: number) =>
    map.set(key, (map.get(key) ?? 0) + value);

  for (const receipt of receipts) {
    add(byCurrency, receipt.currencyCode, receipt.totalMinor);
    if (receipt.currencyCode === currencyCode) add(byCategory, receipt.categoryId, receipt.totalMinor);
  }

  const isOther = (id: string) => Number(id === categoryId("other"));
  return {
    totalMinor: byCurrency.get(currencyCode) ?? 0,
    categories: [...byCategory]
      .filter(([, totalMinor]) => totalMinor > 0)
      .sort(([a, aTotal], [b, bTotal]) => isOther(a) - isOther(b) || bTotal - aTotal)
      .map(([id, totalMinor]) => ({
        id,
        label: categoryLabel(id),
        color: categoryColor(id),
        totalMinor,
      })),
    otherCurrencies: [...byCurrency]
      .filter(([code]) => code !== currencyCode)
      .map(([code, totalMinor]) => ({ currencyCode: code, totalMinor })),
  };
}

export function describeBudget(spentMinor: number, budgetMinor: number, currencyCode: string) {
  const left = budgetMinor - spentMinor;
  const budget = formatRounded(budgetMinor, currencyCode);
  return left >= 0
    ? { text: `${formatRounded(left, currencyCode)} left of ${budget}`, isOver: false }
    : { text: `${formatRounded(-left, currencyCode)} over your ${budget} budget`, isOver: true };
}

export type Insight = {
  /** Changes when there is something new to say, so dismissing it lasts exactly that long. */
  id: string;
  message: PinaMessage;
  /** The category it is about, if any. */
  categoryId?: string;
};

type Facts = {
  now: Date;
  thisMonth: ReceiptSummary[];
  lastMonth: ReceiptSummary[];
  currencyCode: string;
  budgetMinor: number | null;
};

/** Everything Pina could point out this month, most important first. */
export function findInsights(facts: Facts): Insight[] {
  return [budgetInsight(facts), categoryInsight(facts)].filter((insight) => insight !== null);
}

/** Pina speaks up when this much of the budget is gone. */
const NEARLY_SPENT = 0.85;

function budgetInsight({ now, thisMonth, currencyCode, budgetMinor }: Facts): Insight | null {
  if (!budgetMinor) return null;
  const spent = summarize(thisMonth, currencyCode).totalMinor;
  const month = formatMonth(now);
  const id = (level: string) => `budget-${level}-${monthKey(now)}`;

  if (spent > budgetMinor) {
    const over = formatMoney(spent - budgetMinor, currencyCode);
    return {
      id: id("over"),
      message: { mood: "worried", text: `You're ${over} over your ${month} budget.` },
    };
  }
  if (spent >= budgetMinor * NEARLY_SPENT) {
    const percent = Math.floor((spent / budgetMinor) * 100);
    const daysLeft = addDays(monthStart(now, 1), -1).getDate() - now.getDate();
    const rest =
      daysLeft === 0
        ? "It's the last day"
        : daysLeft === 1
          ? "1 day to go"
          : `${daysLeft} days to go`;
    return {
      id: id("near"),
      message: {
        mood: "worried",
        text: `You've used ${percent}% of your ${month} budget. ${rest}.`,
      },
    };
  }
  return null;
}

/** Smaller changes are noise: at least this share, and this much money (in minor units). */
const MIN_INCREASE = 0.15;
const MIN_DIFFERENCE = 2000;

/** The category that grew most, compared with the same days of last month. */
function categoryInsight({ now, thisMonth, lastMonth, currencyCode }: Facts): Insight | null {
  const sameDays = lastMonth.filter(
    (receipt) => fromLocalIso(receipt.purchasedAt).getDate() <= now.getDate(),
  );
  const before = new Map(
    summarize(sameDays, currencyCode).categories.map(({ id, totalMinor }) => [id, totalMinor]),
  );

  const [top] = summarize(thisMonth, currencyCode)
    .categories.map((category) => ({ ...category, before: before.get(category.id) ?? 0 }))
    .filter(({ totalMinor, before }) => {
      const difference = totalMinor - before;
      // Without anything last month there is nothing to compare with.
      return before > 0 && difference >= MIN_DIFFERENCE && difference / before >= MIN_INCREASE;
    })
    .sort((a, b) => b.totalMinor - b.before - (a.totalMinor - a.before));
  if (!top) return null;

  const percent = Math.round(((top.totalMinor - top.before) / top.before) * 100);
  const lastMonthName = formatMonth(monthStart(now, -1));
  const habit = findHabit(
    thisMonth.filter(
      (receipt) => receipt.categoryId === top.id && receipt.currencyCode === currencyCode,
    ),
  );
  return {
    id: `category-${top.id}-${monthKey(now)}`,
    categoryId: top.id,
    message: {
      mood: "thinking",
      text: `${top.label} is up ${percent}% from the same days in ${lastMonthName}.${habit}`,
    },
  };
}

/** " Most of it was Friday evenings.", when that is so. */
function findHabit(receipts: ReceiptSummary[]): string {
  const total = receipts.reduce((sum, receipt) => sum + receipt.totalMinor, 0);

  for (let weekday = 0; weekday < 7; weekday++) {
    const matching = receipts.filter(
      (receipt) => fromLocalIso(receipt.purchasedAt).getDay() === weekday,
    );
    const spent = matching.reduce((sum, receipt) => sum + receipt.totalMinor, 0);
    // One receipt is not a habit.
    if (matching.length < 2 || spent <= total / 2) continue;

    const name = fromLocalIso(matching[0].purchasedAt).toLocaleDateString("en-US", {
      weekday: "long",
    });
    const inEvening = matching.every(
      (receipt) => fromLocalIso(receipt.purchasedAt).getHours() >= 17,
    );
    return inEvening ? ` Most of it was ${name} evenings.` : ` Most of it was on ${name}s.`;
  }
  return "";
}

const monthKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}`;

/** How a receipt is shown in a list. */
export function toRow(receipt: ReceiptSummary, now: Date) {
  const title = receipt.storeName ?? "Unknown shop";
  const items = receipt.itemCount === 1 ? "1 item" : `${receipt.itemCount} items`;
  const date = describeDay(fromLocalIso(receipt.purchasedAt), now);
  return {
    id: receipt.id,
    title,
    initial: [...title][0].toUpperCase(),
    color: categoryColor(receipt.categoryId),
    subtitle: `${categoryLabel(receipt.categoryId)} · ${items} · ${date}`,
    total: formatMoney(-receipt.totalMinor, receipt.currencyCode),
  };
}

export type ReceiptRowData = ReturnType<typeof toRow>;

function describeDay(date: Date, now: Date): string {
  const isSameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (isSameDay(date, now)) return "today";
  if (isSameDay(date, addDays(now, -1))) return "yesterday";
  return date.getFullYear() === now.getFullYear()
    ? formatDay(date)
    : `${formatDay(date)}, ${date.getFullYear()}`;
}

/** Splits a list that is sorted by date into months, for headings. */
export function groupByMonth(receipts: ReceiptSummary[], now: Date) {
  const groups: { title: string; data: ReceiptRowData[] }[] = [];
  for (const receipt of receipts) {
    const date = fromLocalIso(receipt.purchasedAt);
    const month = formatMonth(date);
    const title = date.getFullYear() === now.getFullYear() ? month : `${month} ${date.getFullYear()}`;
    if (groups[groups.length - 1]?.title !== title) groups.push({ title, data: [] });
    groups[groups.length - 1].data.push(toRow(receipt, now));
  }
  return groups;
}
