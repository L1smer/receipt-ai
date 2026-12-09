import Storage from "expo-sqlite/kv-store";

const key = (insightId: string) => `dismissed-insight:${insightId}`;

/** Which of Pina's remarks the user waved away. */
export const insightRepository = {
  isDismissed: (insightId: string) => Storage.getItemSync(key(insightId)) !== null,
  dismiss: (insightId: string) => Storage.setItemSync(key(insightId), "1"),
};
