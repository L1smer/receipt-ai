import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "@/theme";

import { Icon } from "./Icon";

type Props = { label: string; checked: boolean; onChange: (checked: boolean) => void };

export function Checkbox({ label, checked, onChange }: Props) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={styles.row}
    >
      <View style={[styles.box, checked && styles.checked]}>
        {checked && <Icon name="check" color={colors.ink} size={16} strokeWidth={3} />}
      </View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  box: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.mossOutline,
    alignItems: "center",
    justifyContent: "center",
  },
  checked: { borderColor: colors.pineapple, backgroundColor: colors.pineapple },
  label: { flex: 1, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.textSoft },
});
