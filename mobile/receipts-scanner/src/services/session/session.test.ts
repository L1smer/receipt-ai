import type { AuthApi, Tokens } from "../api/authApi";
import { ApiError } from "../api/client";
import { createSession, type SecretStorage } from "./session";

const maksym = { id: "user-1", email: "maksym@example.com", name: "Maksym" };

let clock = 0;
const tokens = (refreshToken: string, account = maksym): Tokens => ({
  accessToken: `access-${refreshToken}`,
  accessExpiresAt: clock + 15 * 60_000,
  refreshToken,
  account,
});

function memory(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  const storage: SecretStorage = {
    get: async (key) => items.get(key) ?? null,
    set: async (key, value) => void items.set(key, value),
    remove: async (key) => void items.delete(key),
  };
  return { items, storage };
}

function fakeAuth(refresh: (token: string) => Promise<Tokens>) {
  return {
    refresh: jest.fn(refresh),
    logOut: jest.fn(async () => {}),
  } as unknown as AuthApi & { refresh: jest.Mock; logOut: jest.Mock };
}

const saved = (refreshToken: string) => JSON.stringify({ refreshToken, account: maksym });
const make = (auth: AuthApi, storage: SecretStorage) => createSession(auth, storage, () => clock);

beforeEach(() => {
  clock = 0;
});
afterEach(() => jest.restoreAllMocks());

test("nobody is signed in on a new phone", async () => {
  const session = make(fakeAuth(async () => tokens("x")), memory().storage);
  expect(session.get()).toEqual({ status: "loading" });
  await expect(session.restore()).resolves.toBeNull();
  expect(session.get()).toEqual({ status: "signedOut" });
});

test("a saved session signs in at start, offline too", async () => {
  const session = make(fakeAuth(async () => tokens("x")), memory({ session: saved("r1") }).storage);
  await expect(session.restore()).resolves.toEqual(maksym);
  expect(session.get()).toEqual({ status: "signedIn", account: maksym });
});

test("a saved session that cannot be read means signing in again", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  const { items, storage } = memory({ session: "{not json" });
  await expect(make(fakeAuth(async () => tokens("x")), storage).restore()).resolves.toBeNull();
  expect(items.has("session")).toBe(false);
});

test("the access token is reused until it nearly expires, then renewed once", async () => {
  const auth = fakeAuth(async () => tokens("r2"));
  const { items, storage } = memory();
  const session = make(auth, storage);
  await session.signIn(tokens("r1"));

  await expect(session.accessToken()).resolves.toBe("access-r1");
  expect(auth.refresh).not.toHaveBeenCalled();

  clock += 15 * 60_000;
  const [a, b] = await Promise.all([session.accessToken(), session.accessToken()]);
  expect([a, b]).toEqual(["access-r2", "access-r2"]);
  expect(auth.refresh).toHaveBeenCalledTimes(1);
  expect(JSON.parse(items.get("session")!).refreshToken).toBe("r2");
});

test("a session the server ended signs out", async () => {
  const auth = fakeAuth(async () => {
    throw new ApiError("refresh_invalid", 401);
  });
  const { items, storage } = memory({ session: saved("r1") });
  const session = make(auth, storage);
  await session.restore();

  await expect(session.accessToken()).rejects.toHaveProperty("code", "refresh_invalid");
  expect(session.get()).toEqual({ status: "signedOut" });
  expect(items.has("session")).toBe(false);
});

test("offline, the session stays", async () => {
  const auth = fakeAuth(async () => {
    throw new ApiError("offline");
  });
  const session = make(auth, memory({ session: saved("r1") }).storage);
  await session.restore();

  await expect(session.accessToken()).rejects.toHaveProperty("code", "offline");
  expect(session.get()).toEqual({ status: "signedIn", account: maksym });
});

test("new tokens that cannot be saved are asked for again with the old one", async () => {
  // The server takes a token again until its replacement is used, so the session goes on.
  const auth = fakeAuth(async () => tokens("r2"));
  const { items, storage } = memory({ session: saved("r1") });
  const session = make(auth, storage);
  await session.restore();
  jest.spyOn(storage, "set").mockRejectedValueOnce(new Error("The key store is busy."));

  await expect(session.accessToken()).rejects.toThrow("busy");
  expect(session.get()).toEqual({ status: "signedIn", account: maksym });
  await expect(session.accessToken()).resolves.toBe("access-r2");

  expect(auth.refresh.mock.calls).toEqual([["r1"], ["r1"]]);
  expect(JSON.parse(items.get("session")!).refreshToken).toBe("r2");
});

test("signing out forgets the session here and ends it on the server", async () => {
  const auth = fakeAuth(async () => tokens("x"));
  const { items, storage } = memory({ session: saved("r1") });
  const session = make(auth, storage);
  await session.restore();
  const listener = jest.fn();
  session.subscribe(listener);

  await session.signOut();

  expect(session.get()).toEqual({ status: "signedOut" });
  expect(items.has("session")).toBe(false);
  expect(auth.logOut).toHaveBeenCalledWith("r1");
  expect(listener).toHaveBeenCalled();
});

test("signing out while tokens are renewed stays signed out", async () => {
  let answer: (value: Tokens) => void = () => {};
  const auth = fakeAuth(() => new Promise((resolve) => (answer = resolve)));
  const { items, storage } = memory({ session: saved("r1") });
  const session = make(auth, storage);
  await session.restore();

  const renewing = session.accessToken();
  await session.signOut();
  answer(tokens("r2"));

  await expect(renewing).rejects.toHaveProperty("code", "not_authenticated");
  expect(session.get()).toEqual({ status: "signedOut" });
  expect(items.has("session")).toBe(false);
});
