import { createAuthApi } from "./authApi";
import { ApiError, createApi } from "./client";

type Call = { url: string; init: RequestInit };

function server(status: number, json?: unknown, headers?: Record<string, string>) {
  const calls: Call[] = [];
  const fetchFn = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(json === undefined ? null : JSON.stringify(json), { status, headers });
  }) as typeof fetch;
  return { calls, api: createApi("http://api", fetchFn) };
}

const tokensJson = {
  access_token: "access",
  token_type: "bearer",
  expires_in: 900,
  refresh_token: "refresh",
  account: { id: "user-1", email: "maksym@example.com", name: "Maksym" },
};

test("sign-up sends JSON and returns the new account's tokens", async () => {
  const { calls, api } = server(201, tokensJson);
  const input = {
    name: "Maksym",
    email: "maksym@example.com",
    password: "Pineapple4!",
  };

  await expect(createAuthApi(api).signUp(input)).resolves.toMatchObject({
    refreshToken: "refresh",
    account: tokensJson.account,
  });
  expect(calls[0].url).toBe("http://api/auth/signup");
  expect(JSON.parse(String(calls[0].init.body))).toEqual({
    name: "Maksym",
    email: "maksym@example.com",
    password: "Pineapple4!",
  });
});

test("log in uses the OAuth2 password form", async () => {
  const { calls, api } = server(200, tokensJson);
  const tokens = await createAuthApi(api, () => 1_000).logIn("maksym@example.com", "Pine apple4!");

  expect(calls[0].url).toBe("http://api/auth/token");
  expect(calls[0].init.headers).toMatchObject({ "Content-Type": "application/x-www-form-urlencoded" });
  expect(String(calls[0].init.body)).toBe("username=maksym%40example.com&password=Pine+apple4%21");
  expect(tokens).toEqual({
    accessToken: "access",
    accessExpiresAt: 1_000 + 900_000,
    refreshToken: "refresh",
    account: tokensJson.account,
  });
});

test("an access token goes in the Authorization header", async () => {
  const { calls, api } = server(200, {});
  await api({ path: "/sync", body: {}, accessToken: "abc" });
  expect(calls[0].init.headers).toMatchObject({ Authorization: "Bearer abc" });
});

test("deleting the account sends a DELETE without a body", async () => {
  const { calls, api } = server(204);
  await expect(createAuthApi(api).deleteAccount("abc")).resolves.toBeUndefined();
  expect(calls[0].url).toBe("http://api/auth/me");
  expect(calls[0].init).toMatchObject({
    method: "DELETE",
    body: undefined,
    headers: { Authorization: "Bearer abc" },
  });
});

test("the server's reasons become ApiErrors", async () => {
  const { api } = server(409, { detail: "email_taken" });
  await expect(api({ path: "/auth/signup" })).rejects.toEqual(new ApiError("email_taken", 409));
});

test("a limit says how long to wait", async () => {
  const limited = server(429, { detail: "too_many_requests" }, { "Retry-After": "840" });
  await expect(limited.api({ path: "/auth/token" })).rejects.toMatchObject({
    code: "too_many_requests",
    retryAfter: 840,
  });
  const silent = server(429, { detail: "too_many_requests" });
  await expect(silent.api({ path: "/auth/token" })).rejects.toHaveProperty("retryAfter", undefined);
});

test("answers the app does not expect are unknown errors", async () => {
  // FastAPI's validation errors have a list as their detail.
  await expect(server(422, { detail: [{ msg: "bad" }] }).api({ path: "/x" })).rejects.toHaveProperty(
    "code",
    "unknown",
  );
  const html = createApi("http://api", (async () => new Response("<html>", { status: 502 })) as typeof fetch);
  await expect(html({ path: "/x" })).rejects.toHaveProperty("code", "unknown");
});

test("no connection is an offline error", async () => {
  const offline = createApi("http://api", (async () => {
    throw new TypeError("Network request failed");
  }) as typeof fetch);
  await expect(offline({ path: "/sync" })).rejects.toHaveProperty("code", "offline");
});
