import { looksLikeEmail, normalizeEmail } from "./account";

test("an email is trimmed and lower case, as the server keeps it", () => {
  expect(normalizeEmail("  Maksym@Example.COM ")).toBe("maksym@example.com");
});

test("obvious typos in an email are caught", () => {
  expect(looksLikeEmail(" maksym@example.com ")).toBe(true);
  for (const typo of ["", "maksym", "maksym@", "maksym@example", "mak sym@example.com"]) {
    expect(looksLikeEmail(typo)).toBe(false);
  }
});
