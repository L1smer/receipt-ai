import { Pressable, StyleSheet, Text } from "react-native";

import { colors, fonts } from "@/theme";

type Props = { label: string; isSelected: boolean; onPress: () => void };

/** One choice out of several. */
export function Chip({ label, isSelected, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected }}
      onPress={onPress}
      style={[styles.chip, isSelected && styles.selected]}
    >
      <Text style={[styles.label, isSelected && styles.labelSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderRadius: 20,
    borderColor: colors.mossOutline,
  },
  selected: { borderColor: colors.cream, backgroundColor: colors.cream },
  label: { fontFamily: fonts.bold, fontSize: 13, color: colors.cream },
  labelSelected: { fontFamily: fonts.extrabold, color: colors.ink },
});
