import { fromLocalIso, toLocalIso } from "./date";
import { formatMoney, formatRounded, parseMoneyInput } from "./money";

test.each([
  [4620, "PLN", "46.20 zł"],
  [4620, "USD", "$46.20"],
  [-100, "USD", "−$1.00"],
  [123456789, "UAH", "1,234,567.89 ₴"],
  [5, "EUR", "€0.05"],
])("%d %s is shown as %s", (minor, currency, text) => {
  expect(formatMoney(minor, currency)).toBe(text);
});

test.each([
  ["8,9", 890],
  ["8.90", 890],
  ["1 299", 129900],
  ["0.29", 29],
  ["", null],
  ["abc", null],
  ["1.234", null],
  ["-5", null],
])("typing %j gives %p", (text, minor) => {
  expect(parseMoneyInput(text)).toBe(minor);
});

test("amounts can be rounded", () => {
  expect(formatRounded(24450, "PLN")).toBe("245 zł");
  expect(formatRounded(150000, "USD")).toBe("$1,500");
  expect(formatRounded(49, "EUR")).toBe("€0");
});

test("a receipt's time survives a round trip", () => {
  expect(toLocalIso(fromLocalIso("2026-03-29T02:05"))).toMatch(/^2026-03-29T0[23]:05$/);
  expect(toLocalIso(fromLocalIso("2026-12-08T18:42"))).toBe("2026-12-08T18:42");
});
