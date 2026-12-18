import type { OcrLine, ParsedReceipt } from "@/models/receipt";

import {
  EXPORT_VERSION,
  parseExport,
  photosToRead,
  readForDataset,
  toJsonl,
  type ExportDeps,
} from "./ocrExport";

const line = (text: string, x: number, y: number): OcrLine => ({
  text,
  confidence: 0.9876,
  x,
  y,
  width: 100,
  height: 20,
  slope: 0,
});

const parsed: ParsedReceipt = {
  storeName: "ZABKA",
  purchasedAt: "2026-12-08T18:42",
  currencyCode: "PLN",
  totalMinor: 399,
  items: [],
};

function setUp(lines: OcrLine[]) {
  const prepared: string[] = [];
  let clock = 0;
  const deps: ExportDeps = {
    preparePhoto: async (uri) => {
      prepared.push(uri);
      return "file:///cache/upright.jpg";
    },
    ocr: {
      modelIds: { latin: "ppocr-v6-small", cyrillic: "easyocr-cyrillic" },
      prepare: async () => {},
      recognize: async () => lines,
    },
    parser: { modelId: "rules-v1", parse: async () => parsed },
    now: () => (clock += 250),
  };
  return { deps, prepared };
}

test("a photo is read like a gallery photo, with its rows and the rules' answer", async () => {
  const { deps, prepared } = setUp([line("SUMA PLN", 60, 100), line("3,99", 300, 101)]);
  const record = await readForDataset(deps, { name: "IMG_4933.HEIC", uri: "file:///folder/a" });

  expect(prepared).toEqual(["file:///folder/a"]);
  expect(record).toMatchObject({
    version: EXPORT_VERSION,
    file: "IMG_4933.HEIC",
    script: "latin",
    ocrModelId: "ppocr-v6-small",
    confidence: 0.988,
    durationMs: 250,
    rules: { parserModelId: "rules-v1", receipt: parsed },
  });
  expect(record.rows.map((row) => row.text)).toEqual(["SUMA PLN 3,99"]);
  expect(record.lines).toHaveLength(2);
});

test("an export survives a crash in the middle of a line", async () => {
  const { deps } = setUp([line("SUMA", 60, 100)]);
  const record = await readForDataset(deps, { name: "r0001.jpg", uri: "file:///r0001.jpg" });
  const text = toJsonl([record]) + '{"file":"r0002.jp';

  expect(parseExport(text)).toEqual([record]);
});

test("only photos that are not in the export yet are read, in name order", () => {
  const done = parseExport(JSON.stringify({ file: "r0002.jpg" }));
  const files = ["r0003.JPG", "ocr-export.jsonl", "r0002.jpg", "notes.txt", "r0001.heic"].map(
    (name) => ({ name }),
  );

  expect(photosToRead(files, done).map((file) => file.name)).toEqual(["r0001.heic", "r0003.JPG"]);
});
