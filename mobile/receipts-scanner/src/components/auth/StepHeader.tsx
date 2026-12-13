import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { IconButton } from "@/components/IconButton";
import { colors, fonts } from "@/theme";

/** The back button, and which step of sign-up this is. */
export function StepHeader({ step }: { step?: 1 | 2 | 3 }) {
  return (
    <View style={styles.header}>
      <IconButton icon="back" label="Back" onPress={() => router.back()} />
      {step && <Text style={styles.step}>Step {step} of 3</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", padding: 16 },
  // As wide a gap on the right as the button on the left, so the text is centred on the screen.
  step: {
    flex: 1,
    marginRight: 44,
    textAlign: "center",
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.textMuted,
  },
});
