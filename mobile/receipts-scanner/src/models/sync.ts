/**
 * The backend's sync messages (`POST /sync`), field for field. A saved receipt travels with its
 * items and its shop's name; photos stay on the phone.
 */

/**
 * The backend refuses longer names and larger quantities (backend/src/backend/sync/schemas.py). The
 * phone would send a refused receipt again and again, and nothing after it would sync.
 */
export const SYNCED_NAME_MAX_LENGTH = 200;
export const QUANTITY_MILLI_MAX = 2 ** 31 - 1;

export type SyncItem = {
  id: string;
  position: number;
  raw_name: string;
  name: string;
  quantity_milli: number;
  unit: string | null;
  unit_price_minor: number | null;
  discount_minor: number;
  total_minor: number;
  category_id: string | null;
  confidence: number | null;
  source: "parsed" | "user";
};

export type SyncReceipt = {
  id: string;
  store_name: string | null;
  /** Local time as printed on the receipt, "YYYY-MM-DDTHH:mm". */
  purchased_at: string | null;
  currency_code: string;
  total_minor: number | null;
  tax_minor: number | null;
  payment_method: string | null;
  source: "camera" | "gallery" | "manual";
  language: string | null;
  script: "latin" | "cyrillic" | null;
  note: string | null;
  created_at: string;
  /** The newer one wins when two phones changed the same receipt. */
  updated_at: string;
  items: SyncItem[];
};

export type DeletedReceipt = { id: string; deleted_at: string };

export type SyncSettings = {
  name: string;
  default_currency: string;
  locale: string;
  monthly_budget_minor: number | null;
  updated_at: string;
};

/** What changed on the phone. */
export type SyncChanges = {
  settings: SyncSettings | null;
  receipts: SyncReceipt[];
  deleted_receipts: DeletedReceipt[];
};

export type SyncRequest = SyncChanges & {
  /** The server's change number at the end of the last sync. */
  since: number;
};

export type SyncResponse = SyncChanges & {
  /** Send it as `since` next time. */
  change: number;
  /** There is more: sync again at once. */
  more: boolean;
};

/** Is `a` a later time than `b`? Both are ISO 8601, perhaps written differently. */
export const isLater = (a: string, b: string): boolean => Date.parse(a) > Date.parse(b);
