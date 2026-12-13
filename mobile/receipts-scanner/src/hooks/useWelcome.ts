import { useState } from "react";

import type { PinaMessage } from "@/models/pina";

export type SocialProvider = "Google" | "Apple";

export const socialNotReady = (provider: SocialProvider) =>
  `${provider} sign-in is coming soon. Use your email for now.`;

const hello: PinaMessage = {
  mood: "wink",
  text: "Hi! I'm Pina. I read your receipts right here on your phone.",
};

export function useWelcome() {
  const [message, setMessage] = useState(hello);
  return {
    message,
    /** Google and Apple need their developer accounts first. Until then Pina says so. */
    continueWith: (provider: SocialProvider) =>
      setMessage({ mood: "thinking", text: socialNotReady(provider) }),
  };
}
