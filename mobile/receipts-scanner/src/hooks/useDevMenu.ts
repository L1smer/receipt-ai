import { router } from "expo-router";
import { useEffect } from "react";

import { sampleData } from "@/repositories";

import { currentUserId, signOut, sync } from "./account";

/** Adds our own entries to Expo's developer menu. They do not exist in a release build. */
export function useDevMenu(onChange: () => void) {
  useEffect(() => {
    if (!__DEV__) return;
    const entry = (name: string, action: () => void) => ({
      name,
      callback: () => {
        action();
        onChange();
      },
      shouldCollapse: true,
    });
    import("expo-dev-client").then(({ registerDevMenuItems }) =>
      registerDevMenuItems([
        entry("Add sample receipts", () => sampleData.add(currentUserId())),
        entry("Remove sample receipts", sampleData.remove),
        entry("Sync now", () => void sync.sync()),
        // Training data for the language model (ml/README.md).
        entry("Export OCR for training", () => router.push("/dev/ocr-export")),
        // Until the profile screen has a button for it.
        entry("Sign out", () => void signOut()),
      ]),
    );
  }, [onChange]);
}
