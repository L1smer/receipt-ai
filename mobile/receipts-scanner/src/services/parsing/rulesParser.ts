import type { ParsedItem, ParsedReceipt, Script } from "@/models/receipt";
import { QUANTITY_MILLI_MAX } from "@/models/sync";

import { parseAmount, trailingAmount } from "./money";
import type { ReceiptParser } from "./ReceiptParser";
import { groupRows, type Row } from "./rows";
import { countLetters, fold, wordMatcher } from "./text";

// What was actually paid. Polish receipts print it below the total when bottle deposits are added.
const isAmountDue = wordMatcher(["do zapłaty", "до сплати", "amount due"]);
const isTotal = wordMatcher([
  "do zapłaty", "suma", "razem", "należność",
  "до сплати", "сума", "всього", "усього", "разом",
  "total", "amount due",
]);
// Rows that contain a total word but are not the total.
const isPartialTotal = wordMatcher([
  "suma ptu", "ptu", "podatek", "sprzed*", "opusty łącznie", "suma opust*", "opakowania zwrotne*",
  "пдв", "податок", "підсумок", "загальна знижка",
  "subtotal", "sub total", "tax", "vat",
]);
const isPayment = wordMatcher([
  "gotówka", "karta", "płatność", "płatności", "reszta", "wpłata",
  "готівка", "картка", "решта", "безготівк*", "оплата", "еквайр*", "термінал",
  "cash", "card", "change", "visa", "mastercard",
]);
const isDiscount = wordMatcher([
  "opust*", "rabat*", "zniżk*", "promocja", "upust*",
  "знижка", "акція", "списано",
  "discount*",
]);
// Repeats a discount that already has its own row.
const isDiscountNote = wordMatcher(["w tym", "в тому числі", "після знижки"]);
const isItemsHeader = wordMatcher(["paragon fiskalny"]);
const isDepositsHeader = wordMatcher(["opakowania zwrotne wydania"]);
// Shop details, barcodes and fiscal numbers, which are neither items nor a shop name.
const isNoise = wordMatcher([
  "nip", "regon", "bdo", "ul", "tel", "www", "kasa", "kasjer", "nr", "paragon", "niefiskalny",
  "ід", "пн", "іпн", "єдрпоу", "вул", "тел", "каса", "касир", "чек", "фн", "зн", "відд",
  "штрих*", "шк", "область", "обл", "район",
  "receipt", "cashier", "invoice", "http*",
]);
// "53-601 Wrocław", or "ul. Prosta 1" even when OCR drops the dot and the space.
const ADDRESS = /(?<!\d)\d{2}-\d{3}(?!\d)|^(?:ul|al|pl|os)[. ]*\p{Lu}.*\d/u;

// "2 x 3,49", "1szt. x4,99", "0,812 kg x 24,99", "4SZT * 1.49". OCR reads szt as 8Zt or SZI, and
// the x may be Latin or Cyrillic.
const QUANTITY_FIRST =
  /(\d+(?:[.,]\d{1,3})?)\s*([s58]z[tli1]|kg|g|l|шт|кг|г|л|pcs)?[.,]?\s*[x×х*]\s*(\d{1,6}[.,]\s?\d{2})/iu;
// "63,10 × 1,000 =": some Ukrainian shops print the price first.
const PRICE_FIRST = /(\d{1,6}[.,]\d{2})\s*[x×х*]\s*(\d+(?:[.,]\d{1,3})?)\s*=/iu;

export function createRulesParser(now: () => Date = () => new Date()): ReceiptParser {
  return {
    modelId: "rules-v1",
    parse: async (lines, script) => parseRows(groupRows(lines), script, now()),
  };
}

function parseRows(rows: Row[], script: Script, now: Date): ParsedReceipt {
  const total = findTotal(rows);
  const itemRows = rows.slice(findItemsStart(rows), total?.sectionEnd ?? rows.length);
  return {
    storeName: findStoreName(rows),
    purchasedAt: findDate(rows, now),
    currencyCode: findCurrency(rows, script),
    totalMinor: total?.minor ?? null,
    items: [...findItems(itemRows), ...findItems(findDepositRows(rows))],
  };
}

/** The total, and where the item list ends: the first total, tax or payment row. */
function findTotal(rows: Row[]): { minor: number | null; sectionEnd: number } | null {
  const sectionEnd = rows.findIndex(
    ({ text }) => isTotal(text) || isPartialTotal(text) || isPayment(text),
  );
  if (sectionEnd === -1) return null;

  const amountAt = (index: number) =>
    // Large totals are often printed as a label with the amount on the next row.
    trailingAmount(rows[index].text) ??
    (index + 1 < rows.length && countLetters(rows[index + 1].text) <= 4
      ? trailingAmount(rows[index + 1].text)
      : null);

  // From the most to the least reliable label.
  for (const matches of [isAmountDue, (t: string) => isTotal(t) && !isPartialTotal(t), isPayment]) {
    for (let i = sectionEnd; i < rows.length; i++) {
      const amount = matches(rows[i].text) ? amountAt(i) : null;
      if (amount && amount.minor > 0) return { minor: amount.minor, sectionEnd };
    }
  }
  return { minor: null, sectionEnd };
}

function findItemsStart(rows: Row[]): number {
  return rows.findIndex(({ text }) => isItemsHeader(text)) + 1;
}

/** Bottle deposits are listed below the total, but they are part of what was paid. */
function findDepositRows(rows: Row[]): Row[] {
  const header = rows.findIndex(({ text }) => isDepositsHeader(text));
  if (header === -1) return [];
  const rest = rows.slice(header + 1);
  const end = rest.findIndex(({ text }) => isPartialTotal(text) || isTotal(text));
  return end === -1 ? [] : rest.slice(0, end);
}

function findItems(rows: Row[]): ParsedItem[] {
  const items: ParsedItem[] = [];
  // A name or a quantity printed on its own rows, waiting for the row with the price.
  let pendingName: Row | null = null;
  let pendingQuantity: Quantity | null = null;

  for (const row of rows) {
    if (isDiscountNote(row.text)) continue;
    const amount = trailingAmount(row.text);

    if (isDiscount(row.text) || (amount && amount.minor < 0)) {
      const item = items[items.length - 1];
      if (item && amount) {
        item.discountMinor += Math.abs(amount.minor);
        item.totalMinor -= Math.abs(amount.minor);
      }
      pendingName = null;
      continue;
    }

    const quantity = readQuantity(row.text);
    const name = cleanName((quantity ? row.text.slice(0, quantity.index) : amount?.before) ?? row.text);
    const named: Row | null =
      countLetters(name) >= 2 && !isNoise(row.text) ? { ...row, text: name } : null;

    // "2 x 3,49" alone ends in a price, but it is the price of one, not of the line.
    const lineTotal = quantity ? quantity.lineTotalMinor : (amount?.minor ?? null);

    if (lineTotal === null) {
      if (quantity) pendingQuantity = quantity;
      if (named) pendingName = joinNames(pendingName, named);
      else if (isNoise(row.text)) pendingName = null;
      continue;
    }

    // A long name runs over several rows, and its last part shares a row with the quantity.
    const source = named && quantity ? joinNames(pendingName, named) : (named ?? pendingName);
    if (!source || lineTotal <= 0 || isNoise(row.text)) continue;

    const used: Quantity | null = quantity ?? pendingQuantity;
    items.push({
      rawName: source.text,
      name: source.text,
      quantityMilli: used?.milli ?? 1000,
      unit: used?.unit ?? null,
      unitPriceMinor: used?.unitPriceMinor ?? null,
      discountMinor: 0,
      totalMinor: lineTotal,
      confidence: Math.min(source.confidence, row.confidence),
    });
    pendingName = null;
    pendingQuantity = null;
  }
  return items;
}

function joinNames(first: Row | null, second: Row): Row {
  if (!first) return second;
  return {
    text: `${first.text} ${second.text}`,
    confidence: Math.min(first.confidence, second.confidence),
  };
}

type Quantity = {
  milli: number;
  unit: string | null;
  unitPriceMinor: number | null;
  index: number;
  /** What is printed after it, as in "2 x 3,49 6,98". */
  lineTotalMinor: number | null;
};

function readQuantity(text: string): Quantity | null {
  const priceFirst = PRICE_FIRST.exec(text);
  const match = priceFirst ?? QUANTITY_FIRST.exec(text);
  if (!match) return null;
  const count = priceFirst ? match[2] : match[1];
  const price = priceFirst ? match[1] : match[3];
  const rest = text.slice(match.index + match[0].length);
  const milli = Math.round(Number(count.replace(",", ".")) * 1000);
  return {
    // A barcode in front of "x 3,49" is not how many were bought.
    milli: milli > QUANTITY_MILLI_MAX ? 1000 : milli,
    unit: priceFirst ? null : readUnit(match[2]),
    unitPriceMinor: parseAmount(price),
    index: match.index,
    lineTotalMinor: trailingAmount(rest)?.minor ?? null,
  };
}

function readUnit(text: string | undefined): string | null {
  const unit = text?.toLowerCase() ?? null;
  return unit && /^[s58]z/.test(unit) ? "szt" : unit;
}

function cleanName(text: string): string {
  return text
    .trim()
    .replace(/[\s-]+[A-GА-Д]$/u, "") // tax-rate letter
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%)]+$/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function findStoreName(rows: Row[]): string | null {
  const itemsStart = findItemsStart(rows);
  const top = rows
    .slice(0, itemsStart > 0 ? itemsStart - 1 : 8)
    .filter(({ text }) => countLetters(text) >= 3);

  for (const { text } of top) {
    const name =
      // Sklep "ŻABKA" nr 1, ТОВ "АТБ-МАРКЕТ"
      /["„”“«»]\s*([^"„”“«»]{2,}?)\s*["„”“«»]/u.exec(text)?.[1] ??
      // ALDI Sp. z o.o., Jeronimo Martins Polska S.A.
      /^(.{2,}?),?\s+(?:sp\.?\s*z\s*o|s\.\s?a\.)/i.exec(text)?.[1];
    if (name && countLetters(name) >= 2) return name;
  }

  const row = top.find(({ text }) => !isNoise(text) && !ADDRESS.test(text));
  const name = row?.text
    .replace(/["'„”“«»]/g, "")
    .replace(/^(sklep|тов|тзов|фоп|пп|дп|магазин)\s+/iu, "")
    .trim();
  return name || null;
}

function findDate(rows: Row[], now: Date): string | null {
  for (const { text } of rows) {
    const ymd = /(?<!\d)(20\d{2})[-./](\d{2})[-./](\d{2})(?!\d)/.exec(text);
    const dmy = /(?<!\d)(\d{2})[-./](\d{2})[-./](20\d{2})(?!\d)/.exec(text);
    const [year, month, day] = ymd
      ? [ymd[1], ymd[2], ymd[3]]
      : dmy
        ? [dmy[3], dmy[2], dmy[1]]
        : [];
    if (!year) continue;

    const date = new Date(Number(year), Number(month) - 1, Number(day));
    const exists = date.getMonth() === Number(month) - 1 && date.getDate() === Number(day);
    if (!exists || date > now) continue;

    return `${year}-${month}-${day}T${findTime(text) ?? findTimeInRows(rows) ?? "00:00"}`;
  }
  return null;
}

function findTime(text: string): string | null {
  // "18:42", or "20-56-00" as some Ukrainian cash registers print it.
  const match =
    /(?<!\d)([01]\d|2[0-3]):([0-5]\d)(?!\d)/.exec(text) ??
    /(?<!\d|-)([01]\d|2[0-3])-([0-5]\d)-[0-5]\d(?!\d)/.exec(text);
  return match ? `${match[1]}:${match[2]}` : null;
}

function findTimeInRows(rows: Row[]): string | null {
  for (const { text } of rows) {
    const time = findTime(text);
    if (time) return time;
  }
  return null;
}

function findCurrency(rows: Row[], script: Script): string | null {
  const text = rows.map((row) => row.text.toUpperCase()).join(" ");
  const folded = fold(text);
  if (/(?<!\p{L})PLN(?!\p{L})|\d\s?ZŁ(?!\p{L})/u.test(text)) return "PLN";
  if (/(?<!\p{L})(UAH|ГРН)(?!\p{L})|₴/u.test(text)) return "UAH";
  if (/(?<!\p{L})EUR(?!\p{L})|€/u.test(text)) return "EUR";
  // No currency printed: the fiscal wording still gives the country away.
  if (script === "cyrillic") return "UAH";
  return /PARAGON|(?<!\p{L})NIP(?!\p{L})|PTU/u.test(folded) ? "PLN" : null;
}
