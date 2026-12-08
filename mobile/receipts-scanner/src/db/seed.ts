import { builtInCategories } from "@/models/category";

import type { DbContext } from "./context";
import { aiModels, categories, currencies, users } from "./schema";

/** Until the user signs in, receipts belong to this local guest. */
export const GUEST_USER_ID = "a0000000-0000-4000-8000-000000000001";

/** Rows the app relies on. Safe to run at every start: existing rows are left alone. */
export function seed({ db, now }: DbContext): void {
  const timestamp = now().toISOString();
  const timestamps = { createdAt: timestamp, updatedAt: timestamp };

  db.transaction((tx) => {
    tx.insert(currencies)
      .values([
        { code: "PLN", symbol: "zł", minorUnits: 2 },
        { code: "UAH", symbol: "₴", minorUnits: 2 },
        { code: "EUR", symbol: "€", minorUnits: 2 },
        { code: "USD", symbol: "$", minorUnits: 2 },
      ])
      .onConflictDoNothing()
      .run();

    tx.insert(users)
      .values({
        id: GUEST_USER_ID,
        displayName: "Guest",
        defaultCurrency: "PLN",
        locale: "en",
        ...timestamps,
      })
      .onConflictDoNothing()
      .run();

    tx.insert(categories)
      .values(
        builtInCategories.map(({ id, key, color }) => ({
          id,
          nameKey: key,
          icon: key,
          color,
          ...timestamps,
        })),
      )
      .onConflictDoNothing()
      .run();

    tx.insert(aiModels)
      .values([
        {
          id: "ppocr-v6-small",
          name: "PP-OCRv6 small",
          version: "6",
          kind: "ocr",
          location: "device",
          runtime: "executorch",
          quantization: "int8",
        },
        {
          id: "easyocr-cyrillic",
          name: "EasyOCR Cyrillic",
          version: "2",
          kind: "ocr",
          location: "device",
          runtime: "executorch",
          quantization: "int8",
        },
        {
          id: "rules-v1",
          name: "Receipt rules",
          version: "1",
          kind: "rules",
          location: "device",
          runtime: "typescript",
        },
      ])
      .onConflictDoNothing()
      .run();
  });
}
