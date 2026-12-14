import { lineItems, parseRuns, receiptImages, receipts, stores } from "@/db/schema";
import type { DbContext } from "@/db/context";
import { GUEST_USER_ID, seed } from "@/db/seed";
import { categoryId } from "@/models/category";
import type { ParsedReceipt } from "@/models/receipt";

import { createReceiptRepository, type ReceiptRepository } from "./receiptRepository";
import { createTestDb } from "./testDb";

const groceries = categoryId("groceries");
const dining = categoryId("dining");

const parsed: ParsedReceipt = {
  storeName: "ZABKA",
  purchasedAt: "2026-12-08T18:42",
  currencyCode: "PLN",
  totalMinor: 1149,
  items: [
    { rawName: "SER TOP", name: "SER TOP", quantityMilli: 1000, unit: "szt", unitPriceMinor: 399, discountMinor: 0, totalMinor: 399, confidence: 0.95 },
    { rawName: "KONCENTRAT", name: "KONCENTRAT", quantityMilli: 1000, unit: "szt", unitPriceMinor: 840, discountMinor: 90, totalMinor: 750, confidence: 0.5 },
  ],
};
const run = {
  ocrModelId: "ppocr-v6-small",
  parserModelId: "rules-v1",
  script: "latin" as const,
  ocrText: "SER TOP 3,99",
  confidence: 0.9,
  durationMs: 1800,
};
const image = { path: "receipts/a.jpg", sha256: "abc", width: 100, height: 200 };

let context: DbContext;
let repository: ReceiptRepository;

beforeEach(async () => {
  context = await createTestDb();
  repository = createReceiptRepository(context);
});

const draft = () =>
  repository.createDraft({ userId: GUEST_USER_ID, currencyCode: "PLN", source: "camera", image });

function saved(overrides: Partial<ParsedReceipt> = {}, category = groceries): string {
  const id = draft();
  repository.saveParsed(id, { ...parsed, ...overrides }, category, run);
  repository.save(id, repository.get(id)!);
  return id;
}

test("a photo is stored before it is read", () => {
  expect(repository.get(draft())).toMatchObject({
    status: "draft",
    imagePath: "receipts/a.jpg",
    items: [],
    totalMinor: null,
  });
});

test("a receipt typed in by hand has no photo and needs no reading", () => {
  const id = repository.createDraft({ userId: GUEST_USER_ID, currencyCode: "PLN", source: "manual" });
  expect(repository.get(id)).toMatchObject({ status: "needs_review", imagePath: null });
});

test("what was read comes back for review", () => {
  const id = draft();
  repository.saveParsed(id, parsed, groceries, run);
  expect(repository.get(id)).toMatchObject({
    ...parsed,
    status: "needs_review",
    categoryId: groceries,
    durationMs: 1800,
    items: parsed.items,
  });
});

test("the user's default currency is kept when none was read", () => {
  const id = draft();
  repository.saveParsed(id, { ...parsed, currencyCode: null }, groceries, run);
  expect(repository.get(id)?.currencyCode).toBe("PLN");
});

test("saving keeps the user's corrections and marks them as theirs", () => {
  const id = draft();
  repository.saveParsed(id, parsed, groceries, run);
  const receipt = repository.get(id)!;
  const [first, second] = receipt.items;
  repository.save(id, {
    ...receipt,
    categoryId: dining,
    totalMinor: 1299,
    items: [first, { ...second, name: "Koncentrat", totalMinor: 900, checked: true }],
  });

  expect(repository.get(id)).toMatchObject({
    status: "saved",
    categoryId: dining,
    totalMinor: 1299,
    items: [
      { name: "SER TOP", checked: false },
      { name: "Koncentrat", rawName: "KONCENTRAT", totalMinor: 900, checked: true },
    ],
  });
  expect(context.db.select().from(parseRuns).get()?.isAccepted).toBe(true);
});

test("a shop is remembered with the user's spelling and category", () => {
  const id = draft();
  repository.saveParsed(id, parsed, groceries, run);
  repository.save(id, { ...repository.get(id)!, storeName: "Żabka", categoryId: dining });

  expect(repository.knownStore("ZABKA")).toEqual({ name: "Żabka", categoryId: dining });
  expect(context.db.select().from(stores).all()).toHaveLength(1);
  expect(repository.knownStore("Lidl")).toBeNull();
});

test("discarding removes the receipt and everything that belongs to it", () => {
  const id = draft();
  repository.saveParsed(id, parsed, groceries, run);
  repository.discard(id);
  for (const table of [receipts, receiptImages, lineItems, parseRuns]) {
    expect(context.db.select().from(table).all()).toEqual([]);
  }
});

test("the list shows saved receipts, newest first", () => {
  draft();
  const older = saved({ purchasedAt: "2026-12-01T10:00" });
  const newer = saved({ purchasedAt: "2026-12-07T10:00" }, dining);
  expect(repository.listSaved(GUEST_USER_ID)).toEqual([
    expect.objectContaining({ id: newer, categoryId: dining, itemCount: 2, totalMinor: 1149 }),
    expect.objectContaining({ id: older, categoryId: groceries, storeName: "ZABKA" }),
  ]);
  expect(repository.countSaved(GUEST_USER_ID)).toBe(2);
});

describe("filtering the list", () => {
  const days = (filter: Parameters<ReceiptRepository["listSaved"]>[1]) =>
    repository.listSaved(GUEST_USER_ID, filter).map((receipt) => receipt.purchasedAt);

  beforeEach(() => {
    saved({ purchasedAt: "2026-11-30T23:59" });
    saved({ purchasedAt: "2026-12-01T00:00" }, dining);
    saved({ purchasedAt: "2026-12-31T23:59" });
    saved({ purchasedAt: "2027-01-01T00:00" });
  });

  test("by days, to the minute", () => {
    expect(days({ from: "2026-12-01", to: "2027-01-01" })).toEqual([
      "2026-12-31T23:59",
      "2026-12-01T00:00",
    ]);
  });

  test("by category", () => {
    expect(days({ categoryId: dining })).toEqual(["2026-12-01T00:00"]);
  });

  test("by number", () => {
    expect(days({ limit: 2 })).toEqual(["2027-01-01T00:00", "2026-12-31T23:59"]);
    expect(days({})).toHaveLength(4);
  });
});

test("unconfirmed receipts can be found again", () => {
  const unfinished = draft();
  saved();
  expect(repository.listUnfinished(GUEST_USER_ID)).toEqual([unfinished]);
});

test("a category total counts each receipt once, in its month and currency", () => {
  saved();
  saved({ totalMinor: 500 });
  saved({ totalMinor: 700 }, dining);
  saved({ totalMinor: 900, purchasedAt: "2026-11-30T10:00" });
  saved({ totalMinor: 1100, currencyCode: "EUR" });
  expect(repository.categoryTotal(GUEST_USER_ID, groceries, "2026-12", "PLN")).toBe(1649);
  expect(repository.categoryTotal(GUEST_USER_ID, categoryId("fun"), "2026-12", "PLN")).toBe(0);
});

test("seeding again changes nothing", () => {
  expect(() => seed(context)).not.toThrow();
});

test("a receipt cannot belong to a user who does not exist", () => {
  expect(() =>
    repository.createDraft({ userId: "nobody", currencyCode: "PLN", source: "manual" }),
  ).toThrow();
});

test("the export has every saved receipt with its items in order", () => {
  saved();
  saved({ storeName: "Lidl", purchasedAt: "2026-12-09T10:00", items: [] });
  draft();

  expect(
    repository
      .listForExport(GUEST_USER_ID)
      .map(({ storeName, items }) => [storeName, items.map(({ name }) => name)]),
  ).toEqual([
    ["Lidl", []],
    ["ZABKA", ["SER TOP", "KONCENTRAT"]],
  ]);
  expect(repository.listForExport("someone-else")).toEqual([]);
});

test("the first receipt's time counts saved receipts only", () => {
  draft();
  expect(repository.firstAddedAt(GUEST_USER_ID)).toBeNull();
  saved();
  expect(repository.firstAddedAt(GUEST_USER_ID)).toBe("2026-12-08T18:00:00.000Z");
});
