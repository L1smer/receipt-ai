import { StyleSheet, View, type ViewProps } from "react-native";

import { colors, radii } from "@/theme";

export function Card({ style, ...props }: ViewProps) {
  return <View style={[styles.card, style]} {...props} />;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.moss, borderRadius: radii.lg, padding: 16 },
});
