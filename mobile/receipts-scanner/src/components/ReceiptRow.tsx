import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "@/theme";

type Props = {
  id: string;
  title: string;
  initial: string;
  color: string;
  subtitle: string;
  total: string;
  isLast: boolean;
};

/** A saved receipt in a card with others. Tapping it opens the receipt. */
export function ReceiptRow({ id, title, initial, color, subtitle, total, isLast }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      style={[styles.row, !isLast && styles.divided]}
      onPress={() => router.push({ pathname: "/receipt/[id]", params: { id } })}
    >
      <View style={[styles.avatar, { backgroundColor: color }]}>
        <Text style={styles.initial}>{initial}</Text>
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Text style={styles.total}>{total}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  divided: { borderBottomWidth: 1, borderBottomColor: colors.mossLine },
  avatar: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  initial: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.forest },
  text: { flex: 1 },
  title: { fontFamily: fonts.bold, fontSize: 14, color: colors.cream },
  subtitle: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  total: {
    fontFamily: fonts.bold,
    fontSize: 14,
    fontVariant: ["tabular-nums"],
    color: colors.cream,
  },
});
