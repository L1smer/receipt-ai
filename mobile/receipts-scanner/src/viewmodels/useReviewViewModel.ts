import { randomUUID } from "expo-crypto";
import { useState } from "react";

import { builtInCategories, categoryLabel } from "@/models/category";
import { formatDay, formatTime, fromLocalIso, toLocalIso } from "@/models/date";
import { formatMoney } from "@/models/money";
import type { ReceiptEdit, ReceiptItem } from "@/models/receipt";
import { receiptRepository } from "@/repositories";
import { deletePhoto, photoUri } from "@/services/images/imageService";

import { finishEdit, newItem, pinaSays, totalOf, uncheckedItems } from "./review";

export function useReviewViewModel(id: string) {
  // Edits stay here until the user saves.
  const [original] = useState(() => receiptRepository.get(id));
  const [edit, setEdit] = useState<ReceiptEdit | null>(
    original && {
      ...original,
      purchasedAt: original.purchasedAt ?? toLocalIso(new Date()),
    },
  );
  /** The line whose editor is open because the user tapped it. */
  const [openItemId, setOpenItemId] = useState<string | null>(null);

  if (!original || !edit) return null;

  const change = (changes: Partial<ReceiptEdit>) => setEdit({ ...edit, ...changes });
  const changeItem = (itemId: string, changes: Partial<ReceiptItem>) =>
    change({
      items: edit.items.map((item) =>
        item.id === itemId ? { ...item, ...changes, checked: true } : item,
      ),
    });

  const date = fromLocalIso(edit.purchasedAt!);
  const total = totalOf(edit);

  return {
    title: edit.storeName || (original.source === "manual" ? "New receipt" : "Unknown shop"),
    subtitle: `${formatDay(date)} · ${formatTime(date)} · ${categoryLabel(edit.categoryId)}`,
    // Pina stays out of the way while the user types.
    message: openItemId ? null : pinaSays({ ...original, ...edit }, original.purchasedAt === null),
    photoUri: original.imagePath && photoUri(original.imagePath),
    isSaved: original.status === "saved",
    /** Opened by mistake: there is nothing worth asking about. */
    isBlank: original.source === "manual" && !edit.storeName && total === 0,

    storeName: edit.storeName ?? "",
    date,
    categoryId: edit.categoryId,
    categories: builtInCategories,
    currencyCode: edit.currencyCode,
    items: edit.items,
    total,
    totalText: formatMoney(total, edit.currencyCode),
    canSave: total > 0,

    /** Pina asks about one line at a time, unless the user is editing another. */
    askingItemId: openItemId ? null : (uncheckedItems(edit.items)[0]?.id ?? null),
    openItemId,
    openItem: setOpenItemId,

    setStoreName: (storeName: string) => change({ storeName }),
    setDate: (value: Date) => change({ purchasedAt: toLocalIso(value) }),
    setCategory: (categoryId: string) => change({ categoryId }),
    setCurrency: (currencyCode: string) => change({ currencyCode }),
    setTotal: (totalMinor: number) => change({ totalMinor }),

    changeItem(itemId: string, changes: { name: string; totalMinor: number }) {
      changeItem(itemId, changes);
      setOpenItemId(null);
    },
    addItem() {
      const item = newItem(randomUUID());
      change({ items: [...edit.items, item] });
      setOpenItemId(item.id);
    },
    removeItem(itemId: string) {
      change({ items: edit.items.filter((item) => item.id !== itemId) });
      setOpenItemId(null);
    },

    save() {
      receiptRepository.save(id, finishEdit(edit, randomUUID));
    },
    discard() {
      receiptRepository.discard(id);
      if (original.imagePath) deletePhoto(original.imagePath);
    },
  };
}
