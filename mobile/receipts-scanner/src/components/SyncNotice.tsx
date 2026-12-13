import { StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "@/theme";

import { Icon } from "./Icon";

/** Says that changes wait for the server, for example while the phone is offline. */
export function SyncNotice({ text }: { text: string }) {
  return (
    <View style={styles.notice} accessibilityLiveRegion="polite">
      <Icon name="cloudOff" color={colors.textMuted} size={16} />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.moss,
  },
  text: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },
});
