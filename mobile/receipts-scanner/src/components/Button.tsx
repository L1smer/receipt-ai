import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { colors, fonts } from "@/theme";

import { Icon, type IconName } from "./Icon";

type Props = {
  label: string;
  onPress: () => void;
  /** `primary` is the one main action on a screen, `danger` one that deletes for good. */
  variant?: "primary" | "danger" | "outline" | "ghost";
  /** `sm` fits inside cards. */
  size?: "lg" | "sm";
  /** Before the label. */
  icon?: IconName;
  disabled?: boolean;
  /** Waiting for its action: a spinner instead of the label, and presses are ignored. */
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "lg",
  icon,
  disabled = false,
  busy = false,
  style,
}: Props) {
  const isFilled = variant === "primary" || variant === "danger";
  const color = disabled ? colors.textDisabled : isFilled ? colors.ink : colors.cream;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      disabled={disabled || busy}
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
      {busy ? (
        <ActivityIndicator color={color} />
      ) : (
        <View style={styles.content}>
          {icon && <Icon name={icon} color={color} />}
          <Text style={[styles.label, size === "sm" && styles.labelSm, { color }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  lg: { minHeight: 54, borderRadius: 27 },
  sm: { minHeight: 38, borderRadius: 19 },
  primary: { backgroundColor: colors.pineapple },
  danger: { backgroundColor: colors.danger },
  outline: { borderWidth: 1.5, borderColor: colors.cream },
  outlineSm: { borderWidth: 1, borderColor: colors.mossOutline },
  ghost: {},
  disabled: { backgroundColor: colors.moss, borderWidth: 0 },
  pressed: { opacity: 0.75 },
  content: { flexDirection: "row", alignItems: "center", gap: 10 },
  label: { fontFamily: fonts.extrabold, fontSize: 15 },
  labelSm: { fontSize: 13 },
});
