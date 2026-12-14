import { useState } from "react";

import { checkPassword, isStrongPassword } from "@/models/password";
import { authApi } from "@/services";

import { signIn } from "./account";
import { authMessage, errorCode } from "./authMessages";
import { signUpDraft } from "./signUpDraft";

/** Step 2 of sign-up. The new account is signed in, and the app moves on by itself. */
export function useCreatePassword() {
  const draft = signUpDraft.get();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [hasAccount, setHasAccount] = useState(false);
  const [isCreating, setCreating] = useState(false);

  const isStrong = isStrongPassword(password);
  const match: "empty" | "same" | "different" =
    confirm === "" ? "empty" : confirm === password ? "same" : "different";

  return {
    /** Null when the sign-up was lost, after a reload for example: the screen goes back to step 1. */
    email: draft?.email ?? null,
    password,
    confirm,
    rules: checkPassword(password),
    match,
    error,
    /** The email already has an account: the screen offers to log in. */
    hasAccount,
    isCreating,
    canCreate: isStrong && match === "same",

    setPassword(value: string) {
      setPassword(value);
      setError(null);
    },
    setConfirm(value: string) {
      setConfirm(value);
      setError(null);
    },

    async create() {
      if (!draft || !isStrong || match !== "same" || isCreating) return;
      setCreating(true);
      try {
        // What the guest set up on this phone becomes the account's.
        await signIn(await authApi.signUp({ ...draft, password }), "phone");
        // Only now: until the sign-in screens close, this one still reads the draft.
        signUpDraft.clear();
      } catch (cause) {
        setError(authMessage(cause));
        setHasAccount(errorCode(cause) === "email_taken");
        setCreating(false);
      }
    },
  };
}
