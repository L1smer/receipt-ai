import { looksLikeEmail, normalizeEmail } from "./account";

test("an email is trimmed and lower case, as the server keeps it", () => {
  expect(normalizeEmail("  Maksym@Example.COM ")).toBe("maksym@example.com");
});

test("obvious typos in an email are caught", () => {
  for (const email of [" maksym@example.com ", "m.k+pina@mail.example.co.uk"]) {
    expect(looksLikeEmail(email)).toBe(true);
  }
  const typos = ["", "maksym", "maksym@", "maksym@example", "mak sym@example.com"];
  for (const typo of [...typos, "maksym@example..com", "maksym@example.com.", "maksym@example.com,"]) {
    expect(looksLikeEmail(typo)).toBe(false);
  }
});
