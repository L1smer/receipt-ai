import { useState } from "react";

import { checkPassword, isStrongPassword } from "@/models/password";
import { authApi } from "@/services";

import { signIn } from "./account";
import { authMessage } from "./authMessages";
import { signUpDraft } from "./signUpDraft";

/** Step 3 of sign-up. The new account is signed in, and the app moves on by itself. */
export function useCreatePassword() {
  const draft = signUpDraft.get();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setCreating] = useState(false);

  const isStrong = isStrongPassword(password);
  const match: "empty" | "same" | "different" =
    confirm === "" ? "empty" : confirm === password ? "same" : "different";

  return {
    /** Null until the email is proven, after a reload for example: the screen goes back. */
    email: draft?.signupToken ? draft.email : null,
    password,
    confirm,
    rules: checkPassword(password),
    match,
    error,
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
      const token = draft?.signupToken;
      if (!token || !isStrong || match !== "same" || isCreating) return;
      setCreating(true);
      try {
        // What the guest set up on this phone becomes the account's.
        await signIn(await authApi.completeSignup(token, password), "phone");
        // Only now: until the sign-in screens close, this one still reads the draft.
        signUpDraft.clear();
      } catch (cause) {
        setError(authMessage(cause));
        setCreating(false);
      }
    },
  };
}
