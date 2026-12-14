import type { SyncRequest, SyncResponse } from "@/models/sync";

import type { Api } from "./client";

export type SyncApi = ReturnType<typeof createSyncApi>;

export function createSyncApi(api: Api) {
  return {
    /** Sends the phone's changes and gets the server's since `request.since`. */
    sync: (accessToken: string, request: SyncRequest) =>
      api<SyncResponse>({ path: "/sync", body: request, accessToken }),
  };
}
