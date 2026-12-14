import { useState } from "react";

import { looksLikeEmail, normalizeEmail } from "@/models/account";

import { signUpDraft } from "./signUpDraft";

type Errors = { name?: string; email?: string };

/** Step 1 of sign-up: name and email. The server sees them in step 2, with the password. */
export function useSignUp(onContinue: () => void) {
  const saved = signUpDraft.get();
  const [name, setName] = useState(saved?.name ?? "");
  const [email, setEmail] = useState(saved?.email ?? "");
  const [errors, setErrors] = useState<Errors>({});

  return {
    name,
    email,
    errors,
    setName(value: string) {
      setName(value);
      setErrors(({ name: _, ...rest }) => rest);
    },
    setEmail(value: string) {
      setEmail(value);
      setErrors(({ email: _, ...rest }) => rest);
    },

    submit() {
      const cleanName = name.trim();
      const found: Errors = {};
      if (!cleanName) found.name = "Tell me what to call you.";
      if (!looksLikeEmail(email)) found.email = "Enter an email like you@example.com.";
      setErrors(found);
      if (found.name || found.email) return;

      signUpDraft.set({ name: cleanName, email: normalizeEmail(email) });
      onContinue();
    },
  };
}
