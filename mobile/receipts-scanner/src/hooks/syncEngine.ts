import type { SyncRequest, SyncResponse } from "@/models/sync";
import type { SyncRepository } from "@/repositories/syncRepository";
import { ApiError } from "@/services/api/client";

export type SyncStatus = {
  /** `offline`: the server could not be reached; the changes wait on the phone. */
  phase: "idle" | "syncing" | "offline" | "failed";
  /** Changes on this phone that the server does not have yet. */
  pending: number;
  lastSyncedAt: string | null;
};

export type SyncDeps = {
  /** The signed-in account, or null. */
  userId: () => string | null;
  repository: Pick<
    SyncRepository,
    "changes" | "apply" | "acknowledge" | "cursor" | "pendingCount" | "lastSyncedAt"
  >;
  send: (request: SyncRequest) => Promise<SyncResponse>;
};

/** Receipts per request. */
const BATCH = 100;
/** Enough rounds for a new phone to download thousands of receipts; then the next sync goes on. */
const MAX_ROUNDS = 50;

export type SyncEngine = ReturnType<typeof createSyncEngine>;

/** Sends the phone's changes and applies the server's, round after round, one sync at a time. */
export function createSyncEngine({ userId, repository, send }: SyncDeps) {
  let status: SyncStatus = { phase: "idle", pending: 0, lastSyncedAt: null };
  let running: Promise<void> | null = null;
  const statusListeners = new Set<() => void>();
  const changeListeners = new Set<() => void>();

  function setStatus(changes: Partial<SyncStatus>) {
    status = { ...status, ...changes };
    statusListeners.forEach((listener) => listener());
  }

  async function run() {
    const user = userId();
    if (!user) return;
    setStatus({ phase: "syncing" });
    let changedHere = false;
    try {
      for (let round = 0; round < MAX_ROUNDS; round++) {
        const { changes, sent } = repository.changes(user, BATCH);
        const response = await send({ since: repository.cursor(user), ...changes });
        // Signed out, or into another account, while waiting: this answer is not theirs.
        if (userId() !== user) return;
        changedHere = repository.apply(user, response) || changedHere;
        repository.acknowledge(sent);
        const full = changes.receipts.length + changes.deleted_receipts.length >= BATCH;
        if (!response.more && !full) break;
      }
      setStatus({ phase: "idle", lastSyncedAt: repository.lastSyncedAt(user) });
    } catch (error) {
      const offline = error instanceof ApiError && error.code === "offline";
      if (!offline) console.warn("Sync failed.", error);
      setStatus({ phase: offline ? "offline" : "failed" });
    } finally {
      if (userId() === user) setStatus({ pending: repository.pendingCount(user) });
      if (changedHere) changeListeners.forEach((listener) => listener());
    }
  }

  return {
    /** Syncs now, or joins the sync already under way. Never throws: the status tells. */
    sync(): Promise<void> {
      running ??= run().finally(() => {
        running = null;
      });
      return running;
    },

    /** After a local change: counts what waits, without a sync. */
    refreshPending() {
      const user = userId();
      setStatus({ pending: user ? repository.pendingCount(user) : 0 });
    },

    status: (): SyncStatus => status,

    onStatus(listener: () => void) {
      statusListeners.add(listener);
      return () => void statusListeners.delete(listener);
    },

    /** After a sync changed data on this phone, so screens can reload. */
    onChange(listener: () => void) {
      changeListeners.add(listener);
      return () => void changeListeners.delete(listener);
    },
  };
}
