import { useState } from "react";
import { Platform, StyleSheet, Text, TextInput, View } from "react-native";

import { colors, fonts } from "@/theme";

export const CODE_LENGTH = 6;

type Props = {
  value: string;
  onChange: (digits: string) => void;
  /** The code was wrong: the boxes turn the warning colour. */
  wrong?: boolean;
  autoFocus?: boolean;
};

/**
 * Six boxes for the emailed code. One invisible field over them takes the typing, so a pasted code
 * or the keyboard's suggestion fills all six at once.
 */
export function CodeBoxes({ value, onChange, wrong = false, autoFocus = false }: Props) {
  const [isFocused, setFocused] = useState(autoFocus);
  const next = value.length;

  return (
    <View style={styles.row}>
      {Array.from({ length: CODE_LENGTH }, (_, index) => (
        <View
          key={index}
          style={[
            styles.box,
            wrong ? styles.wrong : isFocused && index === next && styles.next,
          ]}
        >
          <Text style={styles.digit}>{value[index] ?? ""}</Text>
        </View>
      ))}
      <TextInput
        accessibilityLabel="Code from the email"
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, "").slice(0, CODE_LENGTH))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoFocus={autoFocus}
        keyboardType="number-pad"
        maxLength={CODE_LENGTH}
        textContentType="oneTimeCode"
        autoComplete={Platform.OS === "android" ? "sms-otp" : "one-time-code"}
        caretHidden
        selectionColor="transparent"
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  box: {
    flex: 1,
    height: 60,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.mossOutline,
    backgroundColor: colors.moss,
    alignItems: "center",
    justifyContent: "center",
  },
  next: { borderWidth: 2.5, borderColor: colors.pineapple },
  wrong: { borderWidth: 2, borderColor: colors.blush },
  digit: { fontFamily: fonts.display, fontSize: 22, color: colors.cream },
  // Invisible but still tapped: Android draws the text even in a transparent colour.
  input: { ...StyleSheet.absoluteFillObject, opacity: 0 },
});
