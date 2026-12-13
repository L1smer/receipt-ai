import { useState } from "react";

import { looksLikeEmail, normalizeEmail } from "@/models/account";
import { authApi } from "@/services";

import { signIn } from "./account";
import { authMessage } from "./authMessages";
import { socialNotReady, type SocialProvider } from "./useWelcome";

/** The account is signed in, and the app moves on by itself. Its receipts come with the sync. */
export function useLogIn(initialEmail = "") {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isLoggingIn, setLoggingIn] = useState(false);
  const canLogIn = looksLikeEmail(email) && password.length > 0;

  return {
    email,
    password,
    error,
    /** Not an error: something that is not ready yet. */
    notice,
    isLoggingIn,
    canLogIn,

    setEmail(value: string) {
      setEmail(value);
      setError(null);
    },
    setPassword(value: string) {
      setPassword(value);
      setError(null);
    },
    continueWith: (provider: SocialProvider) => setNotice(socialNotReady(provider)),
    forgotPassword: () => setNotice("Password reset is coming soon."),

    async logIn() {
      if (!canLogIn || isLoggingIn) return;
      setLoggingIn(true);
      setNotice(null);
      try {
        await signIn(await authApi.logIn(normalizeEmail(email), password), "server");
      } catch (cause) {
        setError(authMessage(cause));
        setLoggingIn(false);
      }
    },
  };
}
