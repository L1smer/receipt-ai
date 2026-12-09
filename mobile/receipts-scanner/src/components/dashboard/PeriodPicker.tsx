import { Pressable, StyleSheet, Text, View } from "react-native";

import type { Period } from "@/models/period";
import { colors, fonts } from "@/theme";

const options = [
  { kind: "day", label: "Day" },
  { kind: "week", label: "Week" },
  { kind: "month", label: "Month" },
  { kind: "custom", label: "Custom" },
] as const;

type Props = { selected: Period["kind"]; onSelect: (kind: Period["kind"]) => void };

export function PeriodPicker({ selected, onSelect }: Props) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map(({ kind, label }) => {
        const isSelected = kind === selected;
        return (
          <Pressable
            key={kind}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected }}
            hitSlop={6}
            style={[styles.option, isSelected && styles.selected]}
            onPress={() => onSelect(kind)}
          >
            <Text style={[styles.label, isSelected && styles.labelSelected]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "center", gap: 6 },
  option: { height: 34, justifyContent: "center", paddingHorizontal: 14, borderRadius: 17 },
  selected: { backgroundColor: colors.cream },
  label: { fontFamily: fonts.bold, fontSize: 13, color: colors.textMuted },
  labelSelected: { fontFamily: fonts.extrabold, color: colors.forest },
});
