import { Pressable, StyleSheet, Text, View } from "react-native";

import { Pina } from "@/components/pina/Pina";
import type { PinaMessage } from "@/models/pina";
import { colors, fonts } from "@/theme";

type Props = { message: PinaMessage; onShow: () => void; onDismiss: () => void };

/** Something Pina noticed about the user's spending. */
export function InsightCard({ message, onShow, onDismiss }: Props) {
  return (
    <View style={styles.card}>
      <Pina mood={message.mood} size={72} />
      <View style={styles.content}>
        <Text style={styles.eyebrow}>PINA NOTICED</Text>
        <Text style={styles.text}>{message.text}</Text>
        <View style={styles.buttons}>
          <Pressable
            accessibilityRole="button"
            hitSlop={6}
            style={[styles.button, styles.show]}
            onPress={onShow}
          >
            <Text style={styles.showLabel}>Show me</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            hitSlop={6}
            style={[styles.button, styles.dismiss]}
            onPress={onDismiss}
          >
            <Text style={styles.dismissLabel}>Not now</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    padding: 16,
    paddingLeft: 8,
    borderRadius: 26,
    backgroundColor: colors.cream,
  },
  content: { flex: 1, gap: 10 },
  eyebrow: { fontFamily: fonts.extrabold, fontSize: 11, letterSpacing: 0.9, color: colors.leafDark },
  text: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: colors.ink },
  buttons: { flexDirection: "row", gap: 8 },
  button: { height: 34, justifyContent: "center", paddingHorizontal: 14, borderRadius: 17 },
  show: { backgroundColor: colors.forest },
  showLabel: { fontFamily: fonts.extrabold, fontSize: 13, color: colors.cream },
  dismiss: { borderWidth: 1, borderColor: colors.creamLine },
  dismissLabel: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
});
