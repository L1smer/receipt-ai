import { useEffect } from "react";

import { sampleData } from "@/repositories";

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
        entry("Add sample receipts", sampleData.add),
        entry("Remove sample receipts", sampleData.remove),
      ]),
    );
  }, [onChange]);
}
