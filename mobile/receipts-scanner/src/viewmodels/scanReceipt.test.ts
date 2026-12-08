import { categoryId } from "@/models/category";
import type { OcrLine, ParsedReceipt } from "@/models/receipt";
import { createReceiptRepository } from "@/repositories/receiptRepository";
import { createTestDb, GUEST_USER_ID } from "@/repositories/testDb";

import { scanReceipt, type ScanDeps } from "./scanReceipt";

const line: OcrLine = { text: "SUMA", confidence: 0.97, x: 0, y: 0, width: 9, height: 9, slope: 0 };
const parsed: ParsedReceipt = {
  storeName: "ZABKA",
  purchasedAt: "2026-12-08T18:42",
  currencyCode: "PLN",
  totalMinor: 399,
  items: [
    { rawName: "SOK", name: "SOK", quantityMilli: 1000, unit: null, unitPriceMinor: null, discountMinor: 0, totalMinor: 399, confidence: 0.97 },
  ],
};

async function setUp(overrides: { read?: () => Promise<OcrLine[]>; parsed?: ParsedReceipt } = {}) {
  const receipts = createReceiptRepository(await createTestDb());
  let clock = 0;
  const deps: ScanDeps = {
    storePhoto: async () => ({ path: "receipts/a.jpg", sha256: "abc", width: 10, height: 20 }),
    photoUri: (path) => `file:///documents/${path}`,
    ocr: {
      modelIds: { latin: "ppocr-v6-small", cyrillic: "easyocr-cyrillic" },
      prepare: async () => {},
      recognize: overrides.read ?? (async () => [line]),
    },
    parser: { modelId: "rules-v1", parse: async () => overrides.parsed ?? parsed },
    receipts,
    user: () => ({ id: GUEST_USER_ID, currencyCode: "PLN" }),
    now: () => (clock += 600),
  };
  return { deps, receipts };
}

const photo = { uri: "file:///cache/photo.jpg", source: "camera" as const };

test("a photo becomes a receipt waiting for review", async () => {
  const { deps, receipts } = await setUp();
  const { receiptId, readable } = await scanReceipt(deps, photo);
  expect(readable).toBe(true);
  expect(receipts.get(receiptId)).toMatchObject({
    status: "needs_review",
    storeName: "ZABKA",
    totalMinor: 399,
    categoryId: categoryId("groceries"),
    imagePath: "receipts/a.jpg",
    durationMs: 600,
  });
});

test("a shop the user renamed keeps their name and category", async () => {
  const { deps, receipts } = await setUp();
  const first = await scanReceipt(deps, photo);
  receipts.save(first.receiptId, {
    ...receipts.get(first.receiptId)!,
    storeName: "Żabka",
    categoryId: categoryId("dining"),
  });

  const second = await scanReceipt(deps, photo);
  expect(receipts.get(second.receiptId)).toMatchObject({
    storeName: "Żabka",
    categoryId: categoryId("dining"),
  });
});

test("when reading fails the photo is kept for typing in by hand", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  const { deps, receipts } = await setUp({ read: () => Promise.reject(new Error("out of memory")) });
  const { receiptId, readable } = await scanReceipt(deps, photo);
  expect(readable).toBe(false);
  expect(receipts.get(receiptId)).toMatchObject({
    status: "needs_review",
    imagePath: "receipts/a.jpg",
    items: [],
  });
});

test("a photo of something else is reported as unreadable", async () => {
  const empty = { ...parsed, storeName: null, totalMinor: null, items: [] };
  const { deps } = await setUp({ parsed: empty });
  expect((await scanReceipt(deps, photo)).readable).toBe(false);
});
