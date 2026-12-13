import { useEffect, useSyncExternalStore } from "react";

import { session } from "@/services";

import { startAutoSync } from "./account";

/** Whether someone is signed in. While they are, the phone syncs with the server by itself. */
export function useSession() {
  const status = useSyncExternalStore(session.subscribe, session.get).status;
  const isSignedIn = status === "signedIn";

  useEffect(() => (isSignedIn ? startAutoSync() : undefined), [isSignedIn]);

  return status;
}
