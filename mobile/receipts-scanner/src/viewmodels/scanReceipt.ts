import { categoryId } from "@/models/category";
import type { ReceiptImage, ReceiptSource } from "@/models/receipt";
import type { ReceiptRepository } from "@/repositories/receiptRepository";
import type { Framing } from "@/services/images/imageService";
import type { OcrService } from "@/services/ocr/OcrService";
import { readPhoto } from "@/services/ocr/readPhoto";
import { guessCategory } from "@/services/parsing/categorize";
import type { ReceiptParser } from "@/services/parsing/ReceiptParser";

export type Photo = { uri: string; source: ReceiptSource; framing?: Framing };

export type ScanDeps = {
  storePhoto: (uri: string, framing?: Framing) => Promise<ReceiptImage>;
  photoUri: (path: string) => string;
  ocr: OcrService;
  parser: ReceiptParser;
  receipts: ReceiptRepository;
  user: () => { id: string; currencyCode: string };
  now: () => number;
};

export type ScanResult = { receiptId: string; readable: boolean };

/** From a photo to a receipt ready for review: the states of ADR-006. */
export async function scanReceipt(deps: ScanDeps, photo: Photo): Promise<ScanResult> {
  const { receipts } = deps;
  const user = deps.user();
  const image = await deps.storePhoto(photo.uri, photo.framing);
  const receiptId = receipts.createDraft({
    userId: user.id,
    currencyCode: user.currencyCode,
    source: photo.source,
    image,
  });

  try {
    receipts.markParsing(receiptId);
    const startedAt = deps.now();
    const reading = await readPhoto(deps.ocr, deps.photoUri(image.path));
    const parsed = await deps.parser.parse(reading.lines, reading.script);
    const durationMs = deps.now() - startedAt;

    const known = parsed.storeName ? receipts.knownStore(parsed.storeName) : null;
    receipts.saveParsed(
      receiptId,
      { ...parsed, storeName: known?.name ?? parsed.storeName },
      known?.categoryId ?? categoryId(guessCategory(parsed)),
      {
        ocrModelId: reading.modelId,
        parserModelId: deps.parser.modelId,
        script: reading.script,
        ocrText: reading.lines.map((line) => line.text).join("\n"),
        confidence: reading.confidence,
        durationMs,
      },
    );
    return { receiptId, readable: parsed.items.length > 0 || parsed.totalMinor !== null };
  } catch (error) {
    console.warn("Reading the receipt failed.", error);
    receipts.markUnreadable(receiptId);
    return { receiptId, readable: false };
  }
}
