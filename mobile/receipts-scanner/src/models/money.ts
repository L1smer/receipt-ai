/** The currencies the app knows; db/seed.ts stores them. */
export const currencyCodes = ["PLN", "UAH", "EUR", "USD"] as const;

const symbols: Record<string, string> = { PLN: "zł", UAH: "₴", EUR: "€", USD: "$" };

/** 4620 -> "46.20" */
export function formatAmount(minor: number): string {
  const [whole, cents] = (Math.abs(minor) / 100).toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ",");
  return `${minor < 0 ? "−" : ""}${grouped}.${cents}`;
}

/** 4620, "PLN" -> "46.20 zł" */
export function formatMoney(minor: number, currencyCode: string): string {
  const symbol = symbols[currencyCode] ?? currencyCode;
  const amount = formatAmount(minor);
  return currencyCode === "USD" || currencyCode === "EUR"
    ? amount.replace(/^(−?)/, `$1${symbol}`)
    : `${amount} ${symbol}`;
}

/** 24410, "PLN" -> "244 zł", for where space is short. */
export const formatRounded = (minor: number, currencyCode: string) =>
  formatMoney(Math.round(minor / 100) * 100, currencyCode).replace(".00", "");

/** What the user typed: "8,9", "8.90" and "1 299" all work. Null when it is not an amount. */
export function parseMoneyInput(text: string): number | null {
  const clean = text.replace(/\s/g, "").replace(",", ".");
  return /^\d{1,7}(\.\d{0,2})?$/.test(clean) ? Math.round(Number(clean) * 100) : null;
}
