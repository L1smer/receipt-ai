import { AppState } from "react-native";

import {
  GUEST_USER_ID,
  insightRepository,
  onDatabaseChange,
  receiptRepository,
  syncRepository,
  userRepository,
} from "@/repositories";
import { authApi, session, syncApi } from "@/services";
import type { Tokens } from "@/services/api/authApi";
import { ApiError } from "@/services/api/client";
import { deleteExport } from "@/services/export/exportService";
import { deletePhotosExcept } from "@/services/images/imageService";
import { onReconnect } from "@/services/network";

import { createSyncEngine } from "./syncEngine";

function signedInUserId(): string | null {
  const state = session.get();
  return state.status === "signedIn" ? state.account.id : null;
}

/** The signed-in user, whose receipts the screens show. */
export function currentUserId(): string {
  // Only signed-in screens ask. Right after a sign-out they may render once more as they close.
  return signedInUserId() ?? GUEST_USER_ID;
}

async function withAccessToken<T>(request: (accessToken: string) => Promise<T>): Promise<T> {
  try {
    return await request(await session.accessToken());
  } catch (error) {
    // The server no longer takes this access token: one more try with a new one.
    if (error instanceof ApiError && error.code === "not_authenticated") {
      return request(await session.renewAccessToken());
    }
    throw error;
  }
}

export const sync = createSyncEngine({
  userId: signedInUserId,
  repository: syncRepository,
  send: (request) => withAccessToken((accessToken) => syncApi.sync(accessToken, request)),
});

/**
 * After sign-up (`phone`: what the guest set up here wins) or log in (`server`: the account's
 * settings win). Then the first sync sends this phone's receipts and fetches the account's.
 */
export async function signIn(tokens: Tokens, settingsFrom: "phone" | "server"): Promise<void> {
  userRepository.saveAccount(tokens.account, settingsFrom);
  await session.signIn(tokens);
}

export const signOut = (): Promise<void> => session.signOut();

/**
 * Deletes the account on the server, and then all it has on this phone. When the server cannot be
 * reached or refuses, it throws ApiError and nothing is deleted.
 */
export async function deleteAccount(): Promise<void> {
  const userId = signedInUserId();
  if (!userId) return;
  await withAccessToken(authApi.deleteAccount);
  // Before the data goes: a sync still under way would bring some of it back.
  await session.signOut();
  userRepository.erase(userId);
  insightRepository.setTips(userId, true);
  try {
    deletePhotosExcept(receiptRepository.photoPaths());
    deleteExport();
  } catch (error) {
    console.warn("Some files of the deleted account are still on the phone.", error);
  }
}

/** At app start, once the database is ready. Needs no connection. */
export async function restoreSession(): Promise<void> {
  const account = await session.restore();
  // The phone's copy of the account can be missing, for example after the app was reinstalled.
  if (account) userRepository.saveAccount(account, "server");
}

/** A local change is sent this long after the last write, so a burst of writes is one sync. */
const QUIET_MS = 2_000;
/** While changes wait and the server could not be reached, try again this often. */
const RETRY_MS = 60_000;

/**
 * Keeps the phone and the server in step while signed in: at once, when the connection comes back,
 * when the app comes to the front, soon after each change, and every minute while changes wait.
 * Returns the stop.
 */
export function startAutoSync(): () => void {
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const syncNow = () => void sync.sync();

  const stopReconnect = onReconnect(syncNow);
  const appState = AppState.addEventListener("change", (state) => {
    if (state === "active") syncNow();
  });
  const stopChanges = onDatabaseChange(() => {
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      sync.refreshPending();
      if (sync.status().pending > 0) syncNow();
    }, QUIET_MS);
  });
  const retry = setInterval(() => {
    if (sync.status().pending > 0 && sync.status().phase !== "syncing") syncNow();
  }, RETRY_MS);
  syncNow();

  return () => {
    stopReconnect();
    appState.remove();
    stopChanges();
    clearTimeout(quiet);
    clearInterval(retry);
  };
}
