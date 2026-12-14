import { ApiError } from "@/services/api/client";

import { authMessage } from "./authMessages";

test.each([
  [1, "1 second"],
  [45, "45 seconds"],
  [60, "1 minute"],
  [61, "2 minutes"],
  [840, "14 minutes"],
  [3600, "60 minutes"],
  [5401, "2 hours"],
  [86400, "24 hours"],
])("a limit that ends in %i seconds says to wait %s", (seconds, wait) => {
  const error = new ApiError("too_many_requests", 429, seconds);
  expect(authMessage(error)).toBe(`Too many tries. Try again in ${wait}.`);
});

test("a limit without a time still has a message", () => {
  const error = new ApiError("too_many_requests", 429);
  expect(authMessage(error)).toBe("Too many tries. Please try again later.");
});
