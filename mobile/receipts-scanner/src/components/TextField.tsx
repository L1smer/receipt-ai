import { forwardRef, useState, type ReactNode } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

import { colors, fonts } from "@/theme";

type Props = TextInputProps & {
  label: string;
  /** Under the field, in the warning colour. */
  error?: string | null;
  /** Inside the field on the right, such as a "show password" button. */
  accessory?: ReactNode;
  /** On the label's line on the right, such as a "Forgot?" link. */
  labelAccessory?: ReactNode;
};

export const TextField = forwardRef<TextInput, Props>(function TextField(
  { label, error, accessory, labelAccessory, onFocus, onBlur, style, ...props },
  ref,
) {
  const [isFocused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {labelAccessory}
      </View>
      <View>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error ?? undefined}
          placeholderTextColor={colors.placeholder}
          selectionColor={colors.pineapple}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            accessory ? styles.roomForAccessory : null,
            error ? styles.invalid : isFocused ? styles.focused : null,
            style,
          ]}
          {...props}
        />
        {accessory && <View style={styles.accessory}>{accessory}</View>}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: { gap: 8 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  label: { fontFamily: fonts.bold, fontSize: 13, color: colors.textSoft },
  input: {
    height: 54,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 16,
    borderColor: colors.mossOutline,
    backgroundColor: colors.moss,
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.cream,
  },
  roomForAccessory: { paddingRight: 56 },
  // A thicker border grows inward, so the padding shrinks by as much and the text stays put.
  focused: { borderWidth: 2, paddingLeft: 15, borderColor: colors.pineapple },
  invalid: { borderWidth: 2, paddingLeft: 15, borderColor: colors.blush },
  accessory: { position: "absolute", top: 5, right: 5, bottom: 5, justifyContent: "center" },
  error: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 17, color: colors.blushSoft },
});
