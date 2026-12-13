import { useState } from "react";

import { looksLikeEmail, normalizeEmail } from "@/models/account";
import { authApi } from "@/services";

import { authMessage, errorCode } from "./authMessages";
import { signUpDraft } from "./signUpDraft";

type Errors = { name?: string; email?: string; form?: string };

/** Step 1 of sign-up: name and email. `onCodeSent` goes on to step 2. */
export function useSignUp(onCodeSent: () => void) {
  const saved = signUpDraft.get();
  const [name, setName] = useState(saved?.name ?? "");
  const [email, setEmail] = useState(saved?.email ?? "");
  const [weeklySummary, setWeeklySummary] = useState(saved?.weeklySummary ?? true);
  const [errors, setErrors] = useState<Errors>({});
  const [hasAccount, setHasAccount] = useState(false);
  const [isSending, setSending] = useState(false);

  async function submit() {
    const cleanName = name.trim();
    const found: Errors = {};
    if (!cleanName) found.name = "Tell me what to call you.";
    if (!looksLikeEmail(email)) found.email = "Enter an email like you@example.com.";
    setErrors(found);
    setHasAccount(false);
    if (found.name || found.email || isSending) return;

    const cleanEmail = normalizeEmail(email);
    setSending(true);
    try {
      const resendIn = await authApi.startSignup({ name: cleanName, email: cleanEmail, weeklySummary });
      signUpDraft.set({
        name: cleanName,
        email: cleanEmail,
        weeklySummary,
        resendAt: Date.now() + resendIn * 1000,
        signupToken: null,
      });
      onCodeSent();
    } catch (error) {
      const taken = errorCode(error) === "email_taken";
      setErrors(taken ? { email: authMessage(error) } : { form: authMessage(error) });
      setHasAccount(taken);
    } finally {
      setSending(false);
    }
  }

  return {
    name,
    email,
    weeklySummary,
    errors,
    /** The email already has an account: log in offers to use it. */
    hasAccount,
    isSending,
    setName(value: string) {
      setName(value);
      setErrors(({ name: _, ...rest }) => rest);
    },
    setEmail(value: string) {
      setEmail(value);
      setHasAccount(false);
      setErrors(({ email: _, ...rest }) => rest);
    },
    setWeeklySummary,
    submit,
  };
}
