import { Pressable, StyleSheet } from "react-native";

import { colors } from "@/theme";

import { Icon, type IconName } from "./Icon";

type Props = {
  icon: IconName;
  /** Read aloud by screen readers; the button shows no text. */
  label: string;
  onPress: () => void;
  color?: string;
  /** `round` for headers, `square` for the scanner's bottom bar. */
  shape?: "round" | "square";
  disabled?: boolean;
};

export function IconButton({
  icon,
  label,
  onPress,
  color = colors.cream,
  shape = "round",
  disabled = false,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles[shape], (pressed || disabled) && styles.dimmed]}
    >
      <Icon name={icon} color={color} size={shape === "round" ? 20 : 22} />
    </Pressable>
  );
}

const base = {
  alignItems: "center",
  justifyContent: "center",
  backgroundColor: colors.moss,
} as const;

const styles = StyleSheet.create({
  round: { ...base, width: 44, height: 44, borderRadius: 22 },
  square: { ...base, width: 52, height: 52, borderRadius: 16 },
  dimmed: { opacity: 0.6 },
});
