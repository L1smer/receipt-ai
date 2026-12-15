import type { OcrLine, ParsedReceipt, Script } from "@/models/receipt";
import type { OcrService } from "@/services/ocr/OcrService";
import { readPhoto } from "@/services/ocr/readPhoto";
import type { ReceiptParser } from "@/services/parsing/ReceiptParser";
import { groupRows, type Row } from "@/services/parsing/rows";

/**
 * A developer tool for the training data (ml/README.md): it reads a folder of receipt photos exactly
 * like the app reads a photo from the gallery, and writes what the OCR saw into the same folder.
 * The language model is trained on this text, so it must come from the app's own OCR.
 */

/** The file it writes, one JSON object per line. Reading a folder again skips the photos in it. */
export const EXPORT_FILE = "ocr-export.jsonl";
/** Bump when a field changes meaning, so the training scripts can tell old exports apart. */
export const EXPORT_VERSION = 1;

export type OcrRecord = {
  version: number;
  /** The photo's file name in the folder. The training scripts find the receipt by it. */
  file: string;
  script: Script;
  ocrModelId: string;
  /** Average OCR confidence, 0 to 1. */
  confidence: number;
  durationMs: number;
  /** The printed rows, in the order and form the parser gets them. This is the model's input. */
  rows: Row[];
  /** What the OCR found, before the rows were put together. */
  lines: OcrLine[];
  /** What today's rules parser makes of it: the baseline the model has to beat. */
  rules: { parserModelId: string; receipt: ParsedReceipt };
};

export type ExportDeps = {
  /** Turns the photo upright and to the app's size, as a JPEG the OCR can open. */
  preparePhoto: (uri: string) => Promise<string>;
  ocr: OcrService;
  parser: ReceiptParser;
  now: () => number;
};

const PHOTO = /\.(jpe?g|png|heic|heif|webp)$/i;
export const isPhoto = (name: string) => PHOTO.test(name);

export async function readForDataset(
  deps: ExportDeps,
  photo: { name: string; uri: string },
): Promise<OcrRecord> {
  const startedAt = deps.now();
  const reading = await readPhoto(deps.ocr, await deps.preparePhoto(photo.uri));
  const receipt = await deps.parser.parse(reading.lines, reading.script);
  return {
    version: EXPORT_VERSION,
    file: photo.name,
    script: reading.script,
    ocrModelId: reading.modelId,
    confidence: round(reading.confidence),
    durationMs: deps.now() - startedAt,
    rows: groupRows(reading.lines).map((row) => ({ ...row, confidence: round(row.confidence) })),
    lines: reading.lines,
    rules: { parserModelId: deps.parser.modelId, receipt },
  };
}

/** Reads an earlier export. A line cut off by a crash is skipped, so that photo is read again. */
export function parseExport(text: string): OcrRecord[] {
  const records: OcrRecord[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const record = JSON.parse(line) as OcrRecord;
      if (typeof record.file === "string") records.push(record);
    } catch {
      // Unfinished line.
    }
  }
  return records;
}

export const toJsonl = (records: OcrRecord[]) =>
  records.map((record) => JSON.stringify(record)).join("\n") + "\n";

/** The photos of a folder that are not in the export yet, in name order. */
export function photosToRead<T extends { name: string }>(files: T[], done: OcrRecord[]): T[] {
  const read = new Set(done.map((record) => record.file));
  return files
    .filter((file) => isPhoto(file.name) && !read.has(file.name))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const round = (value: number) => Math.round(value * 1000) / 1000;
