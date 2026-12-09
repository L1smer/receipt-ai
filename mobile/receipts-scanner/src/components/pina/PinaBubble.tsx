import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { colors, fonts } from "@/theme";

/** Pina's speech bubble. The square corner points at Pina, on the left. */
export function PinaBubble({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.bubble, style]} accessibilityLiveRegion="polite">
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    backgroundColor: colors.cream,
  },
  text: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 19, color: colors.ink },
});
