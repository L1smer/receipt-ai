import type { OcrLine, Script } from "@/models/receipt";

/** Reads the text of a photo on the phone (ADR-004). */
export interface OcrService {
  /** Each script's model, as a row in `ai_models`. */
  readonly modelIds: Record<Script, string>;
  /**
   * Makes a script ready to read. The first time, this downloads its model (24 to 33 MB), reporting
   * progress from 0 to 1; after that it works offline.
   */
  prepare(script: Script, onProgress?: (progress: number) => void): Promise<void>;
  /** The photo must already be upright. */
  recognize(imageUri: string, script: Script): Promise<OcrLine[]>;
}
