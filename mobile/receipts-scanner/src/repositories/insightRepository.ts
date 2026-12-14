import Storage from "expo-sqlite/kv-store";

const key = (insightId: string) => `dismissed-insight:${insightId}`;
const tipsKey = (userId: string) => `tips-off:${userId}`;

/** Which of Pina's remarks the user waved away, and whether Pina may make any. Only on this phone. */
export const insightRepository = {
  isDismissed: (insightId: string) => Storage.getItemSync(key(insightId)) !== null,
  dismiss: (insightId: string) => Storage.setItemSync(key(insightId), "1"),

  areTipsOn: (userId: string) => Storage.getItemSync(tipsKey(userId)) === null,
  setTips(userId: string, areOn: boolean) {
    if (areOn) Storage.removeItemSync(tipsKey(userId));
    else Storage.setItemSync(tipsKey(userId), "1");
  },
};
