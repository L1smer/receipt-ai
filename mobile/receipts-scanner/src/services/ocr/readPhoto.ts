import type { OcrLine, Script } from "@/models/receipt";

import type { OcrService } from "./OcrService";

export type Reading = { lines: OcrLine[]; script: Script; modelId: string; confidence: number };

/**
 * On our test receipts the Latin model is at least this sure of Latin text (bar one very dark photo),
 * and never this sure of Cyrillic text.
 */
const SURE = 0.94;

/** Reads a receipt without asking which alphabet it is in. */
export async function readPhoto(ocr: OcrService, uri: string): Promise<Reading> {
  const latin = await read(ocr, uri, "latin");
  if (latin.confidence >= SURE) return latin;

  try {
    // The Cyrillic model knows Latin letters too, so what it reads tells the two apart.
    const cyrillic = await read(ocr, uri, "cyrillic");
    return isMostlyCyrillic(cyrillic.lines) ? cyrillic : latin;
  } catch (error) {
    // Offline before its first download. What the Latin model read is better than nothing.
    console.warn("The Cyrillic model is not available.", error);
    return latin;
  }
}

async function read(ocr: OcrService, uri: string, script: Script): Promise<Reading> {
  const lines = await ocr.recognize(uri, script);
  const confidence =
    lines.reduce((sum, line) => sum + line.confidence, 0) / Math.max(1, lines.length);
  return { lines, script, modelId: ocr.modelIds[script], confidence };
}

function isMostlyCyrillic(lines: OcrLine[]): boolean {
  const text = lines.map((line) => line.text).join("");
  const cyrillic = text.match(/\p{Script=Cyrillic}/gu)?.length ?? 0;
  const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  return cyrillic > latin;
}
