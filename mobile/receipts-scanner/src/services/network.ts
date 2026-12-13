import * as Network from "expo-network";

/** Whether the phone has a connection right now. Unknown counts as online: a request will tell. */
export async function isOnline(): Promise<boolean> {
  const state = await Network.getNetworkStateAsync().catch(() => null);
  return state?.isConnected !== false && state?.isInternetReachable !== false;
}

/** Calls `listener` each time the phone gets a connection back. Returns the unsubscribe. */
export function onReconnect(listener: () => void): () => void {
  let wasOnline = true;
  const subscription = Network.addNetworkStateListener(({ isConnected, isInternetReachable }) => {
    const online = isConnected !== false && isInternetReachable !== false;
    if (online && !wasOnline) listener();
    wasOnline = online;
  });
  return () => subscription.remove();
}
