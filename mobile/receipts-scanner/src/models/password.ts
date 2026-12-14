/** The tiles on the password screen. Keep in step with the backend's `auth/security.py`. */
export const passwordRules = [
  { key: "length", glyph: "8+", label: "Characters", spoken: "At least 8 characters" },
  { key: "uppercase", glyph: "ABC", label: "Uppercase", spoken: "An uppercase letter" },
  { key: "lowercase", glyph: "abc", label: "Lowercase", spoken: "A lowercase letter" },
  { key: "digit", glyph: "123", label: "Digits", spoken: "A digit" },
  { key: "symbol", glyph: '!"$', label: "Symbols", spoken: "A symbol" },
] as const;

export type PasswordRuleKey = (typeof passwordRules)[number]["key"];

const tests: Record<PasswordRuleKey, (password: string) => boolean> = {
  length: (p) => p.length >= 8,
  uppercase: (p) => /[A-Z]/.test(p),
  lowercase: (p) => /[a-z]/.test(p),
  digit: (p) => /[0-9]/.test(p),
  // Letters outside A-Z, such as ł or ї, count as symbols, here and on the server.
  symbol: (p) => /[^A-Za-z0-9]/.test(p),
};

/** The server refuses longer passwords. */
export const PASSWORD_MAX_LENGTH = 128;

export function checkPassword(password: string) {
  return passwordRules.map((rule) => ({ ...rule, met: tests[rule.key](password) }));
}

export function isStrongPassword(password: string): boolean {
  return password.length <= PASSWORD_MAX_LENGTH && checkPassword(password).every((rule) => rule.met);
}
