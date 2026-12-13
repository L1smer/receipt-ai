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
    /** Step 1: emails a code. Resolves to the seconds before another can be sent. */
    async startSignup(input: { name: string; email: string; weeklySummary: boolean }) {
      const body = { name: input.name, email: input.email, weekly_summary: input.weeklySummary };
      const json = await api<{ resend_in: number }>({ path: "/auth/signup", body });
      return json.resend_in;
    },

    /** Step 2: resolves to the token that proves the email in step 3. */
    async verifySignup(email: string, code: string) {
      const json = await api<{ signup_token: string }>({
        path: "/auth/signup/verify",
        body: { email, code },
      });
      return json.signup_token;
    },

    /** Step 3: creates the account and signs it in. */
    async completeSignup(signupToken: string, password: string) {
      const body = { signup_token: signupToken, password };
      return tokens(await api<TokensJson>({ path: "/auth/signup/complete", body }));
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
  };
}
