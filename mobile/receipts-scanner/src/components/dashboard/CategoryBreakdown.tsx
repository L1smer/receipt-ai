import { Pressable, StyleSheet, Text, View } from "react-native";

import { Card } from "@/components/Card";
import { colors, fonts } from "@/theme";

type Category = { id: string; label: string; color: string; totalMinor: number; amount: string };

type Props = { categories: Category[]; onSelect: (categoryId: string) => void };

/**
 * One bar, split by category. The legend is in the same order as the bar, so that it can be read
 * without telling the colours apart.
 */
export function CategoryBreakdown({ categories, onSelect }: Props) {
  return (
    <Card style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        Where it went
      </Text>
      <View style={styles.bar}>
        {categories.map(({ id, color, totalMinor }) => (
          <View key={id} style={[styles.segment, { flex: totalMinor, backgroundColor: color }]} />
        ))}
      </View>
      <View style={styles.legend}>
        {categories.map(({ id, label, color, amount }) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`${label}, ${amount}`}
            accessibilityHint="Show these receipts"
            style={({ pressed }) => [styles.entry, pressed && styles.pressed]}
            onPress={() => onSelect(id)}
          >
            <View style={[styles.dot, { backgroundColor: color }]} />
            <Text style={styles.label} numberOfLines={1}>
              {label}
            </Text>
            <Text style={styles.amount}>{amount}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14, padding: 18, paddingBottom: 12, borderRadius: 26 },
  title: { fontFamily: fonts.extrabold, fontSize: 16, color: colors.cream },
  bar: { flexDirection: "row", gap: 3, height: 14, borderRadius: 7, overflow: "hidden" },
  segment: { minWidth: 4 },
  legend: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  entry: {
    width: "45%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 36,
  },
  pressed: { opacity: 0.6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  label: { flex: 1, fontFamily: fonts.medium, fontSize: 13, color: colors.cream },
  amount: {
    fontFamily: fonts.bold,
    fontSize: 13,
    fontVariant: ["tabular-nums"],
    color: colors.cream,
  },
});
