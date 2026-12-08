// "46,20", "46.20", "1 234,56", "46, 20", with OCR's O for 0 and l/I for 1 allowed after a digit.
const AMOUNT = String.raw`\d{1,3}(?:[  ]\d{3})+[.,] ?[\dOОоo]{2}|\d{1,6}[.,] ?[\dOОоo]{2}`;

// A tax-rate letter (A to G, Latin or Cyrillic) and a currency may follow the amount.
const TRAILING = new RegExp(
  String.raw`(?<![\d.,])(-\s?)?(${AMOUNT})\s*(?:PLN|ZŁ|ZL|UAH|ГРН\.?|₴|€|EUR)?\s*\*?[\s-]*[A-GА-Д]?\s*$`,
  "iu",
);

export function parseAmount(text: string): number | null {
  const digits = text.replace(/[OОоo]/g, "0").replace(/[\s ]/g, "");
  const match = /^(-?)(\d+)[.,](\d{2})$/.exec(digits);
  if (!match) return null;
  const minor = Number(match[2]) * 100 + Number(match[3]);
  return match[1] ? -minor : minor;
}

/** Finds the amount a row ends with, and the text before it. */
export function trailingAmount(text: string): { minor: number; before: string } | null {
  // The tax letter C comes out as a degree sign, or as a third decimal: "4,99℃", "-2.790".
  const match = TRAILING.exec(text.replace(/℃$/, "C").replace(/([.,]\d{2})0$/, "$1C"));
  if (!match) return null;
  const minor = parseAmount(match[2]);
  if (minor === null) return null;
  return { minor: match[1] ? -minor : minor, before: text.slice(0, match.index).trim() };
}
