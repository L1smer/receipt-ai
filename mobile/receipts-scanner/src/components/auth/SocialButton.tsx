import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

import { fonts } from "@/theme";

type Props = {
  provider: "google" | "apple";
  label: string;
  onPress: () => void;
  /** `sm` sits two to a row. */
  size?: "lg" | "sm";
  style?: StyleProp<ViewStyle>;
};

/** "Continue with Google" and "Continue with Apple", in each brand's own colours. */
export function SocialButton({ provider, label, onPress, size = "lg", style }: Props) {
  const logo = size === "sm" ? 18 : 20;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        size === "sm" ? styles.sm : styles.lg,
        provider === "google" ? styles.google : styles.apple,
        pressed && styles.pressed,
        style,
      ]}
    >
      {provider === "google" ? <GoogleLogo size={logo} /> : <AppleLogo size={logo} />}
      <Text
        style={[styles.label, size === "sm" && styles.labelSm, provider === "apple" && styles.light]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function GoogleLogo({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth={3.4}>
      <Path d="M4.48 9.26 A8 8 0 0 1 18.13 6.86" stroke="#EA4335" />
      <Path d="M5.87 17.14 A8 8 0 0 1 4.48 9.26" stroke="#FBBC05" />
      <Path d="M17.66 17.66 A8 8 0 0 1 5.87 17.14" stroke="#34A853" />
      <Path d="M20 12 A8 8 0 0 1 17.66 17.66 M12.5 12 H20" stroke="#4285F4" />
    </Svg>
  );
}

function AppleLogo({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="#FFFFFF">
      <Path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.9-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.7 0 0-2.5-1-2.5-3.7zM14.1 5.8c.6-.8 1.1-1.8 1-2.8-.9 0-2 .6-2.7 1.4-.6.7-1.1 1.7-1 2.7 1 .1 2-.5 2.7-1.3z" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  lg: { minHeight: 54, borderRadius: 27 },
  sm: { minHeight: 52, borderRadius: 26, gap: 8 },
  google: { backgroundColor: "#FFFFFF" },
  apple: { backgroundColor: "#000000" },
  pressed: { opacity: 0.8 },
  label: { fontFamily: fonts.extrabold, fontSize: 15, color: "#1F1F1F" },
  labelSm: { fontSize: 14 },
  light: { color: "#FFFFFF" },
});
