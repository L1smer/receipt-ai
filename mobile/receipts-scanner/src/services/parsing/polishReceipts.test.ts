import type { OcrLine } from "@/models/receipt";

import fixtures from "./fixtures/polishReceipts.json";
import { createRulesParser } from "./rulesParser";
import { findIssues } from "./validate";

// What OCR read on real receipts, with names, addresses and tax numbers replaced.
const parser = createRulesParser(() => new Date(2026, 11, 9));

async function parse(name: keyof typeof fixtures) {
  const lines = fixtures[name].map(([text, confidence, x, y, width, height, slope]) => ({
    text, confidence, x, y, width, height, slope,
  })) as OcrLine[];
  const receipt = await parser.parse(lines, "latin");
  return {
    total: receipt.totalMinor,
    date: receipt.purchasedAt,
    prices: receipt.items.map((item) => item.totalMinor),
    issues: findIssues(receipt),
  };
}

test.each([
  ["zabka-creased-dark", 2518, "2026-10-18T19:26", [499, 620, 1399]],
  ["corner-shop", 4575, "2026-10-25T18:07", [1499, 919, 649, 849, 659]],
  ["zabka-deposit-1", 449, "2026-10-27T13:08", [399, 50]],
  ["zabka-deposit-2", 549, "2026-10-27T13:13", [499, 50]],
  ["zabka-one-item", 399, "2026-10-27T13:15", [399]],
  ["zabka-deposit-3", 200, "2026-10-27T13:19", [150, 50]],
  ["zabka-deposit-4", 749, "2026-10-27T13:24", [699, 50]],
  ["zabka-discount", 1149, "2026-10-27T13:03", [399, 750]],
  ["aldi", 2761, "2026-10-26T17:59", [516, 499, 199, 299, 699, 499, 50]],
  ["zabka-discount-curled", 890, "2026-10-24T21:47", [890]],
  ["zabka-curled-long", 3119, "2026-10-24T21:44", [1299, 880, 890, 50]],
  ["cafe-1", 3100, "2026-10-23T19:09", [1300, 1800]],
  ["cafe-2", 5300, "2026-10-23T17:02", [2400, 1600, 1300]],
] as const)("%s", async (name, total, date, prices) => {
  expect(await parse(name)).toEqual({ total, date, prices, issues: [] });
});
