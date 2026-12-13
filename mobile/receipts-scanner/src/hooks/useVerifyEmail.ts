import { useEffect, useState } from "react";

import type { PinaMessage } from "@/models/pina";
import { authApi } from "@/services";
import { openMailApp } from "@/services/mailApp";

import { authMessage } from "./authMessages";
import { signUpDraft } from "./signUpDraft";

const CODE_LENGTH = 6;
const codeSent: PinaMessage = {
  mood: "focused",
  text: "I sent a 6-digit code to your inbox. It may take a minute.",
};

/** Step 2 of sign-up: the code from the email. `onVerified` goes on to step 3. */
export function useVerifyEmail(onVerified: () => void) {
  const draft = signUpDraft.get();
  const [code, setCode] = useState("");
  const [pinaMessage, setPinaMessage] = useState(codeSent);
  const [isWrong, setWrong] = useState(false);
  const [isChecking, setChecking] = useState(false);
  const [isResending, setResending] = useState(false);
  const [resendAt, setResendAt] = useState(draft?.resendAt ?? 0);
  const now = useClock();

  async function check(value: string) {
    if (!draft || value.length < CODE_LENGTH || isChecking) return;
    // Back here from step 3: the code is used up, but the email is proven already.
    if (signUpDraft.get()?.signupToken) return onVerified();
    setChecking(true);
    try {
      signUpDraft.update({ signupToken: await authApi.verifySignup(draft.email, value) });
      onVerified();
    } catch (error) {
      setWrong(true);
      setPinaMessage({ mood: "worried", text: authMessage(error) });
    } finally {
      setChecking(false);
    }
  }

  return {
    /** Null when the sign-up was lost, after a reload for example: the screen goes back to step 1. */
    email: draft?.email ?? null,
    code,
    pinaMessage,
    isWrong,
    isChecking,
    isResending,
    canVerify: code.length === CODE_LENGTH,
    /** Seconds until a new code may be asked for. */
    resendIn: Math.max(0, Math.ceil((resendAt - now) / 1000)),

    changeCode(value: string) {
      setCode(value);
      setWrong(false);
      // All six digits are in, typed or suggested by the keyboard.
      if (value.length === CODE_LENGTH && value !== code) void check(value);
    },

    verify: () => check(code),

    async resend() {
      if (!draft || isResending) return;
      setResending(true);
      try {
        const resendIn = await authApi.startSignup(draft);
        const next = Date.now() + resendIn * 1000;
        signUpDraft.update({ resendAt: next, signupToken: null });
        setResendAt(next);
        setCode("");
        setWrong(false);
        setPinaMessage({ mood: "focused", text: "I sent you a new code. The old one no longer works." });
      } catch (error) {
        setPinaMessage({ mood: "worried", text: authMessage(error) });
      } finally {
        setResending(false);
      }
    },

    async openMail() {
      if (!(await openMailApp())) {
        setPinaMessage({ mood: "thinking", text: "I couldn't find an email app. Check your inbox on the web." });
      }
    },
  };
}

/** The time, once a second. */
function useClock(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
