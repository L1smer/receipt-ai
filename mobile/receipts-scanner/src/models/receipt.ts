import type { receipts } from "@/db/schema";

/** One piece of text found by OCR, usually part of a printed row. In pixels of the photo. */
export type OcrLine = {
  text: string;
  /** 0 to 1. */
  confidence: number;
  /** The centre of the text. */
  x: number;
  y: number;
  /** Measured along and across the text, so a tilted photo does not change them. */
  width: number;
  height: number;
  /** How much the text drops per pixel to the right. 0 is level. */
  slope: number;
};

export type Script = "latin" | "cyrillic";

/** Money is in minor units (grosze, kopiyky), quantities in thousandths. */
export type ParsedItem = {
  rawName: string;
  name: string;
  quantityMilli: number;
  unit: string | null;
  unitPriceMinor: number | null;
  discountMinor: number;
  /** What the line adds to the total, after its discount. */
  totalMinor: number;
  /** 0 to 1, or null when nothing was read (typed by hand). */
  confidence: number | null;
};

export type ParsedReceipt = {
  storeName: string | null;
  /** Local time as printed, "YYYY-MM-DDTHH:mm". The time is 00:00 when only a date was found. */
  purchasedAt: string | null;
  currencyCode: string | null;
  totalMinor: number | null;
  items: ParsedItem[];
};

export type ReceiptSource = (typeof receipts.$inferSelect)["source"];
export type ReceiptStatus = (typeof receipts.$inferSelect)["status"];

export type ReceiptItem = ParsedItem & {
  id: string;
  /** True once the user typed or confirmed it. */
  checked: boolean;
};

/** What the user can change on the review screen. */
export type ReceiptEdit = {
  storeName: string | null;
  purchasedAt: string | null;
  currencyCode: string;
  totalMinor: number | null;
  categoryId: string;
  items: ReceiptItem[];
};

export type ReceiptDetails = ReceiptEdit & {
  id: string;
  status: ReceiptStatus;
  source: ReceiptSource;
  /** Relative to the app's documents folder. */
  imagePath: string | null;
  /** How long reading the photo took. */
  durationMs: number | null;
};

export type ReceiptSummary = {
  id: string;
  storeName: string | null;
  categoryId: string;
  itemCount: number;
  purchasedAt: string;
  currencyCode: string;
  totalMinor: number;
};

/** A saved receipt with everything the user can see of it, for the export. */
export type ExportedReceipt = Omit<ReceiptSummary, "itemCount"> & {
  items: Pick<
    ParsedItem,
    "name" | "quantityMilli" | "unit" | "unitPriceMinor" | "discountMinor" | "totalMinor"
  >[];
};

export type ReceiptImage = {
  path: string;
  sha256: string;
  width: number;
  height: number;
};
