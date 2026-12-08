import { formatAmount, formatMoney } from "@/models/money";
import type { PinaMessage } from "@/models/pina";
import type { ReceiptDetails, ReceiptEdit, ReceiptItem } from "@/models/receipt";
import { itemNeedsReview, sumItems } from "@/services/parsing/validate";

/** Lines the user should look at: read badly, and not confirmed yet. */
export const uncheckedItems = (items: ReceiptItem[]) =>
  items.filter((item) => !item.checked && itemNeedsReview(item));

/** The printed total, or what the items add up to when none was found. */
export const totalOf = (receipt: Pick<ReceiptDetails, "totalMinor" | "items">) =>
  receipt.totalMinor ?? sumItems(receipt.items);

/** A line the user is about to fill in. */
export const newItem = (id: string): ReceiptItem => ({
  id,
  rawName: "",
  name: "",
  quantityMilli: 1000,
  unit: null,
  unitPriceMinor: null,
  discountMinor: 0,
  totalMinor: 0,
  confidence: null,
  checked: true,
});

/** The receipt as it is stored when the user presses Save. */
export function finishEdit(edit: ReceiptEdit, newId: () => string): ReceiptEdit {
  const totalMinor = totalOf(edit);
  // Without the lines the user added and then left empty.
  const items = edit.items.filter((item) => item.name.trim() || item.totalMinor !== 0);
  if (items.length > 0) return { ...edit, totalMinor, items };

  // The category is stored on the lines, so a receipt always needs at least one.
  const name = edit.storeName?.trim() || "Purchase";
  return { ...edit, totalMinor, items: [{ ...newItem(newId()), rawName: name, name, totalMinor }] };
}

type Reviewed = Pick<
  ReceiptDetails,
  "source" | "status" | "items" | "totalMinor" | "currencyCode" | "durationMs"
>;

/**
 * What Pina says about the receipt, most urgent first. Pina stays out of receipts typed in by hand
 * and of ones that were already saved.
 */
export function pinaSays(receipt: Reviewed, dateWasMissing: boolean): PinaMessage | null {
  if (receipt.source === "manual" || receipt.status === "saved") return null;

  const message = describe(receipt);
  // Never let a made-up date slip through unnoticed.
  if (dateWasMissing) {
    return { mood: "thinking", text: `${message.text} I found no date, so I put today.` };
  }
  return message;
}

function describe(receipt: Reviewed): PinaMessage {
  const { items, currencyCode } = receipt;
  if (items.length === 0) {
    return { mood: "worried", text: "I couldn't make out any items. Can you add them?" };
  }

  const count = items.length === 1 ? "1 item" : `${items.length} items`;
  const seconds = receipt.durationMs === null ? "" : ` in ${(receipt.durationMs / 1000).toFixed(1)} s`;

  const [unsure, ...others] = uncheckedItems(items);
  if (unsure) {
    const smudged = others.length === 0 ? "One price was" : `${others.length + 1} prices were`;
    const question = `is ${unsure.name} ${formatAmount(unsure.totalMinor)}?`;
    return { mood: "thinking", text: `Got ${count}${seconds}. ${smudged} smudged: ${question}` };
  }

  if (receipt.totalMinor === null) {
    return { mood: "thinking", text: `Got ${count}${seconds}, but no total. Is this sum right?` };
  }

  const sum = sumItems(items);
  if (sum !== receipt.totalMinor) {
    const total = formatMoney(receipt.totalMinor, currencyCode);
    return {
      mood: "thinking",
      text: `The items add up to ${formatMoney(sum, currencyCode)}, but the total says ${total}. Can you check?`,
    };
  }

  return items.some((item) => item.checked)
    ? { mood: "wink", text: "Thanks! It all adds up to the total. Ready to save." }
    : { mood: "wink", text: `Got ${count}${seconds}, and it all adds up. Ready to save.` };
}
