import {
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";

// The core tables of docs/ERDs. Ids are UUIDs, timestamps are ISO 8601 in UTC, and money is in minor
// units (grosze, kopiyky).

const timestamps = {
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
};
const deletedAt = text("deleted_at");

export const currencies = sqliteTable("currencies", {
  code: text("code").primaryKey(),
  symbol: text("symbol").notNull(),
  minorUnits: integer("minor_units").notNull(),
});

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  /** Null for the guest who uses the app before signing in. */
  email: text("email").unique(),
  displayName: text("display_name").notNull(),
  defaultCurrency: text("default_currency")
    .notNull()
    .references(() => currencies.code),
  locale: text("locale").notNull(),
  monthlyBudgetMinor: integer("monthly_budget_minor"),
  ...timestamps,
});

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  /** Null for the categories that come with the app. */
  userId: text("user_id").references(() => users.id),
  parentId: text("parent_id").references((): AnySQLiteColumn => categories.id),
  /** Built-in categories have a key to translate, the user's own have a name. */
  nameKey: text("name_key"),
  name: text("name"),
  icon: text("icon").notNull(),
  color: text("color").notNull(),
  ...timestamps,
  deletedAt,
});

export const stores = sqliteTable("stores", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  normalizedName: text("normalized_name").notNull().unique(),
  taxId: text("tax_id"),
  countryCode: text("country_code"),
  defaultCategoryId: text("default_category_id").references(() => categories.id),
  ...timestamps,
  deletedAt,
});

export const receipts = sqliteTable("receipts", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  storeId: text("store_id").references(() => stores.id),
  currencyCode: text("currency_code")
    .notNull()
    .references(() => currencies.code),
  /** Local time as printed on the receipt, "YYYY-MM-DDTHH:mm". */
  purchasedAt: text("purchased_at"),
  totalMinor: integer("total_minor"),
  taxMinor: integer("tax_minor"),
  paymentMethod: text("payment_method"),
  /** The states of ADR-006. */
  status: text("status", { enum: ["draft", "parsing", "needs_review", "saved"] }).notNull(),
  source: text("source", { enum: ["camera", "gallery", "manual"] }).notNull(),
  language: text("language"),
  script: text("script", { enum: ["latin", "cyrillic"] }),
  note: text("note"),
  ...timestamps,
  deletedAt,
});

const receiptId = () =>
  text("receipt_id")
    .notNull()
    .references(() => receipts.id, { onDelete: "cascade" });

export const receiptImages = sqliteTable("receipt_images", {
  id: text("id").primaryKey(),
  receiptId: receiptId(),
  pageNo: integer("page_no").notNull(),
  /** Relative to the app's documents folder, whose own path can change when the app updates. */
  localUri: text("local_uri"),
  remoteKey: text("remote_key"),
  sha256: text("sha256").notNull(),
  widthPx: integer("width_px").notNull(),
  heightPx: integer("height_px").notNull(),
  capturedAt: text("captured_at").notNull(),
});

export const lineItems = sqliteTable("line_items", {
  id: text("id").primaryKey(),
  receiptId: receiptId(),
  position: integer("position").notNull(),
  /** What OCR read. `name` is what the user sees and may correct. */
  rawName: text("raw_name").notNull(),
  name: text("name").notNull(),
  /** Thousandths, so 0.812 kg is 812. */
  quantityMilli: integer("quantity_milli").notNull(),
  unit: text("unit"),
  unitPriceMinor: integer("unit_price_minor"),
  discountMinor: integer("discount_minor").notNull(),
  totalMinor: integer("total_minor").notNull(),
  categoryId: text("category_id").references(() => categories.id),
  confidence: real("confidence"),
  source: text("source", { enum: ["parsed", "user"] }).notNull(),
  ...timestamps,
  deletedAt,
});

export const aiModels = sqliteTable("ai_models", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  version: text("version").notNull(),
  kind: text("kind", { enum: ["ocr", "llm", "rules"] }).notNull(),
  location: text("location", { enum: ["device", "cloud"] }).notNull(),
  runtime: text("runtime").notNull(),
  quantization: text("quantization"),
});

export const parseRuns = sqliteTable("parse_runs", {
  id: text("id").primaryKey(),
  receiptId: receiptId(),
  ocrModelId: text("ocr_model_id").references(() => aiModels.id),
  /** The parser: the rules for now, the language model later (ADR-005). */
  llmModelId: text("llm_model_id")
    .notNull()
    .references(() => aiModels.id),
  status: text("status", { enum: ["ok", "failed"] }).notNull(),
  fallbackReason: text("fallback_reason"),
  ocrText: text("ocr_text"),
  resultJson: text("result_json"),
  confidence: real("confidence"),
  durationMs: integer("duration_ms").notNull(),
  isAccepted: integer("is_accepted", { mode: "boolean" }).notNull(),
  errorCode: text("error_code"),
  createdAt: text("created_at").notNull(),
});

// Sync with the backend (offline mode). Triggers in migration 0002 fill the outbox.

/** What changed on this phone and is not on the server yet: one row per receipt or settings. */
export const syncOutbox = sqliteTable(
  "sync_outbox",
  {
    entity: text("entity", { enum: ["receipt", "settings"] }).notNull(),
    entityId: text("entity_id").notNull(),
    /** The owner at the time: once a receipt is deleted, no row is left to ask. */
    userId: text("user_id").notNull(),
    /** For a deleted receipt, when it was deleted. */
    changedAt: text("changed_at").notNull(),
  },
  (table) => [primaryKey({ columns: [table.entity, table.entityId] })],
);

/** Per account: the server's change number at the end of the last sync. */
export const syncState = sqliteTable("sync_state", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  serverChange: integer("server_change").notNull(),
  lastSyncedAt: text("last_synced_at").notNull(),
});
