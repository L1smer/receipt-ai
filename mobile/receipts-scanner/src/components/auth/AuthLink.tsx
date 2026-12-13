import { Pressable, StyleSheet, Text } from "react-native";

import { colors, fonts } from "@/theme";

type Props = { question: string; action: string; onPress: () => void };

/** "Already have an account? Log in". */
export function AuthLink({ question, action, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${question} ${action}`}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text style={styles.question}>
        {question} <Text style={styles.action}>{action}</Text>
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: "center", minHeight: 32, justifyContent: "center" },
  pressed: { opacity: 0.6 },
  question: { fontFamily: fonts.regular, fontSize: 14, color: colors.textSoft, textAlign: "center" },
  action: { fontFamily: fonts.extrabold, color: colors.pineapple },
});
