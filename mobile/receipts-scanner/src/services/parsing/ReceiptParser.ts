import type { OcrLine, ParsedReceipt, Script } from "@/models/receipt";

/** Turns OCR text into a receipt. The rules implement it now, the language model later (ADR-005). */
export interface ReceiptParser {
  /** Matches a row in `ai_models`. */
  readonly modelId: string;
  parse(lines: OcrLine[], script: Script): Promise<ParsedReceipt>;
}
