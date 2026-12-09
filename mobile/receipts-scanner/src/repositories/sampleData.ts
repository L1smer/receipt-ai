import { eq } from "drizzle-orm";

import type { DbContext } from "@/db/context";
import { receipts } from "@/db/schema";
import { categoryId, type CategoryKey } from "@/models/category";
import { toLocalIso } from "@/models/date";
import { monthStart } from "@/models/period";

import { createReceiptRepository } from "./receiptRepository";

const NOTE = "sample";

type Sample = [day: number, hour: number, store: string, category: CategoryKey, totalMinor: number];

/** Days that have not happened yet are left out. */
const thisMonth: Sample[] = [
  [1, 10, "Biedronka", "groceries", 8640],
  [2, 18, "Żabka", "groceries", 2315],
  [2, 8, "MPK Wrocław", "transport", 12900],
  [3, 17, "Rossmann", "health", 4890],
  [5, 12, "Lidl", "groceries", 13430],
  [6, 15, "IKEA", "home", 7999],
  [7, 20, "Cinema City", "fun", 5800],
  [8, 9, "Corner Café", "dining", 890],
  [8, 18, "Green Market", "groceries", 4620],
  [12, 16, "Auchan", "groceries", 15210],
  [18, 11, "Orlen", "transport", 21040],
  [23, 13, "Empik", "other", 6990],
];
const lastMonth: Sample[] = [
  [2, 10, "Biedronka", "groceries", 14120],
  [3, 8, "MPK Wrocław", "transport", 12900],
  [5, 12, "Lidl", "groceries", 16210],
  [6, 20, "Corner Café", "dining", 9800],
  [16, 16, "Auchan", "groceries", 11830],
  [21, 20, "Pizzeria Roma", "dining", 10400],
];

/** Receipts to work on the dashboard with. Development only. */
export function addSampleReceipts(context: DbContext, userId: string): void {
  removeSampleReceipts(context);
  const now = context.now();

  const start = monthStart(now);
  const firstFriday = 1 + ((5 - start.getDay() + 7) % 7);
  const fridays: Sample[] = [
    [firstFriday, 19, "Corner Café", "dining", 7450],
    [firstFriday, 21, "Pizzeria Roma", "dining", 5300],
  ];

  add([...thisMonth, ...fridays], 0);
  add(lastMonth, -1);

  function add(samples: Sample[], monthOffset: number) {
    const repository = createReceiptRepository(context);
    for (const [day, hour, store, category, totalMinor] of samples) {
      const month = monthStart(now, monthOffset);
      const date = new Date(month.getFullYear(), month.getMonth(), day, hour, 15);
      if (date > now) continue;

      const id = repository.createDraft({ userId, currencyCode: "PLN", source: "manual" });
      repository.save(id, {
        storeName: store,
        purchasedAt: toLocalIso(date),
        currencyCode: "PLN",
        totalMinor,
        categoryId: categoryId(category),
        items: [
          {
            id: context.newId(),
            rawName: store,
            name: store,
            quantityMilli: 1000,
            unit: null,
            unitPriceMinor: null,
            discountMinor: 0,
            totalMinor,
            confidence: null,
            checked: true,
          },
        ],
      });
      context.db.update(receipts).set({ note: NOTE }).where(eq(receipts.id, id)).run();
    }
  }
}

/** Leaves the user's own receipts alone. */
export function removeSampleReceipts({ db }: DbContext): void {
  db.delete(receipts).where(eq(receipts.note, NOTE)).run();
}
