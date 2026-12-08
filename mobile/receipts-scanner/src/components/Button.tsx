import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";

import { colors, fonts } from "@/theme";

type Props = {
  label: string;
  onPress: () => void;
  /** `primary` is the one main action on a screen. */
  variant?: "primary" | "outline" | "ghost";
  /** `sm` fits inside cards. */
  size?: "lg" | "sm";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "lg",
  disabled = false,
  style,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[size],
        styles[variant],
        size === "sm" && variant === "outline" && styles.outlineSm,
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text
        style={[
          styles.label,
          size === "sm" && styles.labelSm,
          variant === "primary" && styles.labelPrimary,
          disabled && styles.labelDisabled,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  lg: { minHeight: 54, borderRadius: 27 },
  sm: { minHeight: 38, borderRadius: 19 },
  primary: { backgroundColor: colors.pineapple },
  outline: { borderWidth: 1.5, borderColor: colors.cream },
  outlineSm: { borderWidth: 1, borderColor: colors.mossOutline },
  ghost: {},
  disabled: { backgroundColor: colors.moss, borderWidth: 0 },
  pressed: { opacity: 0.75 },
  label: { fontFamily: fonts.extrabold, fontSize: 15, color: colors.cream },
  labelSm: { fontSize: 13 },
  labelPrimary: { color: colors.ink },
  labelDisabled: { color: colors.textDisabled },
});
