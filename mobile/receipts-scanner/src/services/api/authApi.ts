import type { Account } from "@/models/account";

import type { Api } from "./client";

/** A session's tokens. The access token is short-lived, the refresh token renews it. */
export type Tokens = {
  accessToken: string;
  /** When the access token stops working, in milliseconds since 1970. */
  accessExpiresAt: number;
  refreshToken: string;
  account: Account;
};

type TokensJson = {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  account: Account;
};

export type AuthApi = ReturnType<typeof createAuthApi>;

/** Sign-up, log in and sessions (backend/src/backend/auth). */
export function createAuthApi(api: Api, now = Date.now) {
  const tokens = (json: TokensJson): Tokens => ({
    accessToken: json.access_token,
    accessExpiresAt: now() + json.expires_in * 1000,
    refreshToken: json.refresh_token,
    account: { id: json.account.id, email: json.account.email, name: json.account.name },
  });

  return {
    /** Creates the account and signs it in. */
    async signUp(input: { name: string; email: string; password: string }) {
      const body = { name: input.name, email: input.email, password: input.password };
      return tokens(await api<TokensJson>({ path: "/auth/signup", body }));
    },

    async logIn(email: string, password: string) {
      const body = new URLSearchParams({ username: email, password });
      return tokens(await api<TokensJson>({ path: "/auth/token", body }));
    },

    async refresh(refreshToken: string) {
      const body = { refresh_token: refreshToken };
      return tokens(await api<TokensJson>({ path: "/auth/refresh", body }));
    },

    logOut: (refreshToken: string) =>
      api<void>({ path: "/auth/logout", body: { refresh_token: refreshToken } }),

    /** Deletes the account with everything the server has of it. */
    deleteAccount: (accessToken: string) =>
      api<void>({ path: "/auth/me", method: "DELETE", accessToken }),
  };
}
