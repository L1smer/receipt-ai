import { checkPassword, isStrongPassword } from "./password";

const unmet = (password: string) =>
  checkPassword(password)
    .filter((rule) => !rule.met)
    .map((rule) => rule.key);

// The same cases as the backend's test_password_rules_match_the_app.
test("the rules match the server's", () => {
  expect(unmet("Pineapple4!")).toEqual([]);
  expect(unmet("Pineapple4")).toEqual(["symbol"]);
  expect(unmet("")).toEqual(["length", "uppercase", "lowercase", "digit", "symbol"]);
  expect(unmet("ab1!")).toEqual(["length", "uppercase"]);
  expect(unmet("Zażółć123")).toEqual([]);
});

test("a strong password meets every rule and fits the server's limit", () => {
  expect(isStrongPassword("Pineapple4!")).toBe(true);
  expect(isStrongPassword("Pineapple4")).toBe(false);
  expect(isStrongPassword(`Aa1!${"x".repeat(124)}`)).toBe(true);
  expect(isStrongPassword(`Aa1!${"x".repeat(125)}`)).toBe(false);
});
