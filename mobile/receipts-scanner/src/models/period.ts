import { formatDay, formatMonth, toLocalIso } from "./date";

export type Period =
  | { kind: "day" | "week" | "month" }
  /** Both days are included. */
  | { kind: "custom"; first: Date; last: Date };

/** Days as "YYYY-MM-DD". `to` is the first day after the period. */
export type DayRange = { from: string; to: string };

const day = (date: Date) => toLocalIso(date).slice(0, 10);

/** Counts by calendar day, so a change to or from summer time makes no difference. */
export const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export const monthStart = (date: Date, offset = 0) =>
  new Date(date.getFullYear(), date.getMonth() + offset, 1);

export function monthRange(date: Date, offset = 0): DayRange {
  return { from: day(monthStart(date, offset)), to: day(monthStart(date, offset + 1)) };
}

export function rangeOf(period: Period, now: Date): DayRange {
  switch (period.kind) {
    case "day":
      return { from: day(now), to: day(addDays(now, 1)) };
    case "week": {
      // Weeks start on Monday, which getDay() counts as 1.
      const monday = addDays(now, -((now.getDay() + 6) % 7));
      return { from: day(monday), to: day(addDays(monday, 7)) };
    }
    case "month":
      return monthRange(now);
    case "custom":
      return { from: day(period.first), to: day(addDays(period.last, 1)) };
  }
}

/** The caption above the total. */
export function describePeriod(period: Period, now: Date): string {
  switch (period.kind) {
    case "day":
      return "Spent today";
    case "week":
      return "Spent this week";
    case "month":
      return `Spent in ${formatMonth(now)}`;
    case "custom": {
      const [first, last] = [period.first, period.last].map((date) =>
        date.getFullYear() === now.getFullYear()
          ? formatDay(date)
          : `${formatDay(date)}, ${date.getFullYear()}`,
      );
      return first === last ? `Spent on ${first}` : `Spent ${first} – ${last}`;
    }
  }
}
