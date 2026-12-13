import type { SyncChanges, SyncRequest, SyncResponse } from "@/models/sync";
import type { Sent } from "@/repositories/syncRepository";
import { ApiError } from "@/services/api/client";

import { createSyncEngine, type SyncDeps } from "./syncEngine";

const nothing: SyncChanges = { settings: null, receipts: [], deleted_receipts: [] };
const answer = (changes: Partial<SyncResponse> = {}): SyncResponse => ({
  ...nothing,
  change: 7,
  more: false,
  ...changes,
});

/** A repository with `pending` queued changes, each sent once. */
function fakeRepository(pending = 0) {
  let queued = pending;
  const repository = {
    changes: jest.fn(() => {
      const sent: Sent[] = queued > 0 ? [{ entity: "settings", entityId: "u", changedAt: "t" }] : [];
      return { changes: nothing, sent };
    }),
    apply: jest.fn((_user: string, response: SyncResponse) => response.receipts.length > 0),
    acknowledge: jest.fn((sent: Sent[]) => {
      queued -= sent.length;
    }),
    cursor: jest.fn(() => 3),
    pendingCount: jest.fn(() => queued),
    lastSyncedAt: jest.fn(() => "2026-12-13T12:00:00.000Z"),
  };
  return repository;
}

function engine(deps: Partial<SyncDeps> & Pick<SyncDeps, "send">) {
  const repository = fakeRepository(1);
  return {
    repository,
    sync: createSyncEngine({ userId: () => "user-1", repository, ...deps }),
  };
}

afterEach(() => jest.restoreAllMocks());

test("sends the changes since the last sync, applies the answer and empties the queue", async () => {
  const send = jest.fn(async (_request: SyncRequest) => answer());
  const { sync, repository } = engine({ send });

  await sync.sync();

  expect(send).toHaveBeenCalledWith({ since: 3, ...nothing });
  expect(repository.apply).toHaveBeenCalledWith("user-1", answer());
  expect(repository.acknowledge).toHaveBeenCalled();
  expect(sync.status()).toEqual({
    phase: "idle",
    pending: 0,
    lastSyncedAt: "2026-12-13T12:00:00.000Z",
  });
});

test("keeps asking while the server has more", async () => {
  const send = jest
    .fn()
    .mockResolvedValueOnce(answer({ more: true }))
    .mockResolvedValueOnce(answer({ more: true }))
    .mockResolvedValueOnce(answer());
  await engine({ send }).sync.sync();
  expect(send).toHaveBeenCalledTimes(3);
});

test("offline, the changes wait and the status says so", async () => {
  const send = jest.fn(async () => {
    throw new ApiError("offline");
  });
  const { sync, repository } = engine({ send });

  await sync.sync();

  expect(repository.acknowledge).not.toHaveBeenCalled();
  expect(sync.status()).toMatchObject({ phase: "offline", pending: 1 });
});

test("another failure is reported, and the changes still wait", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  const { sync } = engine({
    send: async () => {
      throw new ApiError("unknown", 500);
    },
  });
  await sync.sync();
  expect(sync.status()).toMatchObject({ phase: "failed", pending: 1 });
});

test("one sync at a time: a second call joins the first", async () => {
  let finish: (value: SyncResponse) => void = () => {};
  const send = jest.fn(() => new Promise<SyncResponse>((resolve) => (finish = resolve)));
  const { sync } = engine({ send });

  const first = sync.sync();
  const second = sync.sync();
  expect(sync.status().phase).toBe("syncing");
  finish(answer());
  await Promise.all([first, second]);

  expect(send).toHaveBeenCalledTimes(1);
});

test("an answer that arrives after signing out is dropped", async () => {
  let user: string | null = "user-1";
  const { sync, repository } = engine({
    userId: () => user,
    send: async () => {
      user = null;
      return answer();
    },
  });
  await sync.sync();
  expect(repository.apply).not.toHaveBeenCalled();
});

test("screens hear when a sync changed data here", async () => {
  const listener = jest.fn();
  const { sync } = engine({ send: async () => answer({ receipts: [] }) });
  sync.onChange(listener);
  await sync.sync();
  expect(listener).not.toHaveBeenCalled();

  const changed = engine({
    send: async () =>
      answer({ receipts: [{ id: "r" } as SyncResponse["receipts"][number]] }),
  });
  changed.sync.onChange(listener);
  await changed.sync.sync();
  expect(listener).toHaveBeenCalledTimes(1);
});

test("nobody signed in, nothing to do", async () => {
  const send = jest.fn();
  await engine({ userId: () => null, send }).sync.sync();
  expect(send).not.toHaveBeenCalled();
});
