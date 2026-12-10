import { categoryId, type CategoryKey } from "@/models/category";
import type { ReceiptSummary } from "@/models/receipt";

import { describeBudget, findInsights, groupByMonth, summarize, toRow } from "./dashboard";

const now = new Date(2026, 11, 8, 18, 0);

const receipt = (
  key: CategoryKey,
  totalMinor: number,
  purchasedAt = "2026-12-04T12:00",
  currencyCode = "PLN",
): ReceiptSummary => ({
  id: "1",
  storeName: "Green Market",
  categoryId: categoryId(key),
  itemCount: 7,
  purchasedAt,
  currencyCode,
  totalMinor,
});

describe("the summary", () => {
  test("adds up categories, largest first and Other last", () => {
    const { totalMinor, categories } = summarize(
      [receipt("other", 9000), receipt("dining", 100), receipt("groceries", 200), receipt("dining", 300)],
      "PLN",
    );
    expect(totalMinor).toBe(9600);
    expect(categories.map(({ label, totalMinor }) => [label, totalMinor])).toEqual([
      ["Dining", 400],
      ["Groceries", 200],
      ["Other", 9000],
    ]);
  });

  test("keeps other currencies apart, and does not lose them", () => {
    const summary = summarize(
      [receipt("dining", 100), receipt("dining", 4200, undefined, "UAH"), receipt("fun", 800, undefined, "UAH")],
      "PLN",
    );
    expect(summary.totalMinor).toBe(100);
    expect(summary.categories).toHaveLength(1);
    expect(summary.otherCurrencies).toEqual([{ currencyCode: "UAH", totalMinor: 5000 }]);
  });

  test("the categories always add up to the total", () => {
    const { totalMinor, categories } = summarize(
      [receipt("fun", 333), receipt("home", 667), receipt("health", 1)],
      "PLN",
    );
    expect(categories.reduce((sum, category) => sum + category.totalMinor, 0)).toBe(totalMinor);
  });

  test("of nothing is nothing", () => {
    expect(summarize([], "PLN")).toEqual({ totalMinor: 0, categories: [], otherCurrencies: [] });
  });
});

test("the budget says what is left, or how far over it is", () => {
  expect(describeBudget(64280, 150000, "USD")).toEqual({ text: "$857 left of $1,500", isOver: false });
  expect(describeBudget(150000, 150000, "PLN")).toEqual({ text: "0 zł left of 1,500 zł", isOver: false });
  expect(describeBudget(162000, 150000, "PLN")).toEqual({
    text: "120 zł over your 1,500 zł budget",
    isOver: true,
  });
});

describe("what Pina notices", () => {
  const insights = (
    thisMonth: ReceiptSummary[],
    lastMonth: ReceiptSummary[] = [],
    budgetMinor: number | null = null,
  ) => findInsights({ now, thisMonth, lastMonth, currencyCode: "PLN", budgetMinor });
  const texts = (...args: Parameters<typeof insights>) =>
    insights(...args).map(({ message }) => message.text);

  test("a category that grew, and the habit behind it", () => {
    expect(
      texts(
        [
          receipt("dining", 7000, "2026-12-04T19:00"),
          receipt("dining", 4200, "2026-12-04T21:30"),
          receipt("dining", 1000, "2026-12-07T12:00"),
        ],
        [receipt("dining", 10000, "2026-11-06T19:00")],
      ),
    ).toEqual([
      "Dining is up 22% from the same days in November. Most of it was Friday evenings.",
    ]);
  });

  test("only the same days of last month count", () => {
    // Spent later in November than today's date, so there is nothing to compare with yet.
    expect(texts([receipt("dining", 12200)], [receipt("dining", 10000, "2026-11-20T19:00")])).toEqual([]);
  });

  test("small changes and new categories are not worth mentioning", () => {
    expect(texts([receipt("dining", 11000)], [receipt("dining", 10000, "2026-11-02T10:00")])).toEqual([]);
    expect(texts([receipt("dining", 1500)], [receipt("dining", 500, "2026-11-02T10:00")])).toEqual([]);
    expect(texts([receipt("dining", 99000)], [])).toEqual([]);
  });

  test("one visit is not a habit", () => {
    const [text] = texts(
      [receipt("dining", 20000, "2026-12-04T19:00")],
      [receipt("dining", 10000, "2026-11-06T19:00")],
    );
    expect(text).toBe("Dining is up 100% from the same days in November.");
  });

  test("a budget that is nearly or fully spent, before anything else", () => {
    expect(texts([receipt("dining", 84900)], [], 100000)).toEqual([]);
    expect(texts([receipt("dining", 85000)], [], 100000)).toEqual([
      "You've used 85% of your December budget. 23 days to go.",
    ]);
    expect(
      texts([receipt("dining", 112000)], [receipt("dining", 50000, "2026-11-02T10:00")], 100000)[0],
    ).toBe("You're 120.00 zł over your December budget.");
  });

  test("going over the budget is new, even after the first warning was dismissed", () => {
    const [near] = insights([receipt("dining", 90000)], [], 100000);
    const [over] = insights([receipt("dining", 110000)], [], 100000);
    expect(near.id).not.toBe(over.id);
  });
});

describe("a row in the list", () => {
  test.each([
    ["2026-12-08T09:00", "today"],
    ["2026-12-07T23:59", "yesterday"],
    ["2026-12-01T09:00", "Dec 1"],
    ["2025-12-08T09:00", "Dec 8, 2025"],
  ])("from %s says %s", (purchasedAt, day) => {
    expect(toRow(receipt("groceries", 4620, purchasedAt), now)).toMatchObject({
      title: "Green Market",
      initial: "G",
      subtitle: `Groceries · 7 items · ${day}`,
      total: "−46.20 zł",
    });
  });

  test("of an unknown shop still has a title", () => {
    expect(toRow({ ...receipt("other", 1), storeName: null, itemCount: 1 }, now)).toMatchObject({
      title: "Unknown shop",
      subtitle: "Other · 1 item · Dec 4",
    });
  });
});

test("receipts are grouped by month, across years", () => {
  const groups = groupByMonth(
    [
      receipt("fun", 1, "2026-12-04T10:00"),
      receipt("fun", 1, "2026-12-01T10:00"),
      receipt("fun", 1, "2026-11-30T10:00"),
      receipt("fun", 1, "2025-11-30T10:00"),
    ],
    now,
  );
  expect(groups.map(({ title, data }) => [title, data.length])).toEqual([
    ["December", 2],
    ["November", 1],
    ["November 2025", 1],
  ]);
});
