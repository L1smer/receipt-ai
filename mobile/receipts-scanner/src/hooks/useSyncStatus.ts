import { useSyncExternalStore } from "react";

import { sync } from "./account";

/** A line for the dashboard while changes wait for the server, or null when all is synced. */
export function useSyncStatus(): string | null {
  const { phase, pending } = useSyncExternalStore(sync.onStatus, sync.status);
  if (pending === 0) return null;
  const changes = pending === 1 ? "1 change" : `${pending} changes`;
  if (phase === "offline") return `Offline · ${changes} will sync when you're back online`;
  if (phase === "failed") return `${changes} not synced yet · trying again soon`;
  return `Syncing ${changes}…`;
}
