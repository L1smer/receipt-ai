import type { Account } from "@/models/account";

import type { AuthApi, Tokens } from "../api/authApi";
import { ApiError } from "../api/client";

export type SessionState =
  /** The saved session is still being read. */
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; account: Account };

/** Encrypted key-value storage: expo-secure-store in the app, a Map in the tests. */
export type SecretStorage = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
};

type Saved = { refreshToken: string; account: Account };

const KEY = "session";
/** An access token this close to expiring is renewed first. */
const MARGIN_MS = 30_000;

export type Session = ReturnType<typeof createSession>;

/**
 * Who is signed in. The refresh token is kept across app starts; the access token only in memory.
 * Offline, a saved session still counts as signed in: only the server can end it.
 */
export function createSession(auth: AuthApi, storage: SecretStorage, now = Date.now) {
  let state: SessionState = { status: "loading" };
  let refreshToken: string | null = null;
  let access: { token: string; expiresAt: number } | null = null;
  let renewing: Promise<string> | null = null;
  const listeners = new Set<() => void>();

  function setState(next: SessionState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  async function keep(tokens: Tokens) {
    const saved: Saved = { refreshToken: tokens.refreshToken, account: tokens.account };
    await storage.set(KEY, JSON.stringify(saved));
    refreshToken = tokens.refreshToken;
    access = { token: tokens.accessToken, expiresAt: tokens.accessExpiresAt };
  }

  async function forget() {
    refreshToken = null;
    access = null;
    await storage.remove(KEY).catch((error) => console.warn("The session was not removed.", error));
    setState({ status: "signedOut" });
  }

  /** Swaps the refresh token for new tokens. Signs out if the server ended the session. */
  function renew(): Promise<string> {
    renewing ??= (async () => {
      const token = refreshToken;
      if (!token) throw new ApiError("not_authenticated");
      try {
        const tokens = await auth.refresh(token);
        // Signed out while waiting: the session must stay ended.
        if (refreshToken !== token) throw new ApiError("not_authenticated");
        await keep(tokens);
        setState({ status: "signedIn", account: tokens.account });
        return tokens.accessToken;
      } catch (error) {
        if (error instanceof ApiError && error.code === "refresh_invalid" && refreshToken === token) {
          await forget();
        }
        throw error;
      }
    })().finally(() => {
      renewing = null;
    });
    return renewing;
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    get: (): SessionState => state,

    /** Reads the saved session; needs no connection. Resolves to its account, or null. */
    async restore(): Promise<Account | null> {
      let saved: Saved | null = null;
      try {
        const raw = await storage.get(KEY);
        saved = raw ? (JSON.parse(raw) as Saved) : null;
      } catch (error) {
        // A reset key store, for example: the user signs in again.
        console.warn("The saved session could not be read.", error);
      }
      if (!saved) {
        await forget();
        return null;
      }
      refreshToken = saved.refreshToken;
      setState({ status: "signedIn", account: saved.account });
      return saved.account;
    },

    async signIn(tokens: Tokens): Promise<void> {
      await keep(tokens);
      setState({ status: "signedIn", account: tokens.account });
    },

    /** Ends the session on this phone at once, and on the server when it can be reached. */
    async signOut(): Promise<void> {
      const token = refreshToken;
      await forget();
      if (token) auth.logOut(token).catch(() => {});
    },

    /** A working access token, renewed when needed. Throws ApiError, `offline` included. */
    async accessToken(): Promise<string> {
      if (access && access.expiresAt - MARGIN_MS > now()) return access.token;
      return renew();
    },

    /** After the server refused the access token, for example because its secret changed. */
    renewAccessToken: (): Promise<string> => renew(),
  };
}
