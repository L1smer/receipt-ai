import { StyleSheet, Text, View } from "react-native";

import { colors, fonts } from "@/theme";

export function OrDivider({ label = "or" }: { label?: string }) {
  return (
    <View
      style={styles.row}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.line} />
      <Text style={styles.label}>{label}</Text>
      <View style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 8 },
  line: { flex: 1, height: 1, backgroundColor: colors.mossOutline },
  label: { fontFamily: fonts.bold, fontSize: 12, color: colors.textMuted },
});
