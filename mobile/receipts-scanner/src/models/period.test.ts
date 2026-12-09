import { describePeriod, monthRange, rangeOf } from "./period";

const tuesday = new Date(2026, 11, 8, 18, 42);

test.each([
  ["day", "2026-12-08", "2026-12-09"],
  ["week", "2026-12-07", "2026-12-14"],
  ["month", "2026-12-01", "2027-01-01"],
] as const)("a %s runs from %s up to %s", (kind, from, to) => {
  expect(rangeOf({ kind }, tuesday)).toEqual({ from, to });
});

test("a week starts on Monday, also when today is Sunday or Monday", () => {
  expect(rangeOf({ kind: "week" }, new Date(2026, 11, 13)).from).toBe("2026-12-07");
  expect(rangeOf({ kind: "week" }, new Date(2026, 11, 7)).from).toBe("2026-12-07");
});

test("the clocks going back do not shift a week", () => {
  // In Poland the clocks change on Sunday, 25 October 2026.
  expect(rangeOf({ kind: "week" }, new Date(2026, 9, 25, 23, 30))).toEqual({
    from: "2026-10-19",
    to: "2026-10-26",
  });
});

test("a custom period includes its last day", () => {
  const period = { kind: "custom", first: new Date(2026, 10, 20), last: new Date(2026, 10, 30) } as const;
  expect(rangeOf(period, tuesday)).toEqual({ from: "2026-11-20", to: "2026-12-01" });
  expect(describePeriod(period, tuesday)).toBe("Spent Nov 20 – Nov 30");
});

test("the month before January is December", () => {
  expect(monthRange(new Date(2027, 0, 15), -1)).toEqual({ from: "2026-12-01", to: "2027-01-01" });
});

test("captions", () => {
  expect(describePeriod({ kind: "month" }, tuesday)).toBe("Spent in December");
  const sameDay = new Date(2025, 4, 1);
  expect(describePeriod({ kind: "custom", first: sameDay, last: sameDay }, tuesday)).toBe(
    "Spent on May 1, 2025",
  );
});
