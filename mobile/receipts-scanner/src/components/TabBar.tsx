import { router, usePathname } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fonts } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { Pina } from "./pina/Pina";

/** How far Pina's button rises above the bar. */
const RISE = 28;

/** Home on the left, Pina, who scans, in the middle, and the profile on the right. */
export function TabBar() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  return (
    <View style={styles.container}>
      <View style={[styles.bar, { paddingBottom: insets.bottom + 6 }]}>
        <Tab icon="home" label="Home" href="/" isActive={pathname === "/"} />
        <View style={styles.tab} />
        <Tab
          icon="profile"
          label="Profile"
          href="/profile"
          isActive={pathname === "/profile"}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Scan with Pina"
        style={({ pressed }) => [styles.scan, pressed && styles.pressed]}
        onPress={() => router.push("/scan")}
      >
        <Pina mood="happy" size={46} />
      </Pressable>
    </View>
  );
}

type TabProps = { icon: IconName; label: string; href: "/" | "/profile"; isActive: boolean };

function Tab({ icon, label, href, isActive }: TabProps) {
  const color = isActive ? colors.pineapple : colors.textMuted;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      style={styles.tab}
      onPress={() => router.navigate(href)}
    >
      <Icon name={icon} size={24} strokeWidth={1.8} color={color} />
      <Text style={[styles.label, isActive && styles.labelActive, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Includes the part of Pina's button above the bar, because Android ignores touches outside.
  container: { marginTop: -RISE, paddingTop: RISE, alignItems: "center", pointerEvents: "box-none" },
  bar: { flexDirection: "row", paddingTop: 8, paddingHorizontal: 8, backgroundColor: colors.forestDeep },
  tab: { flex: 1, minHeight: 50, alignItems: "center", justifyContent: "center", gap: 4 },
  label: { fontFamily: fonts.bold, fontSize: 11 },
  labelActive: { fontFamily: fonts.extrabold },
  scan: {
    position: "absolute",
    top: 8,
    width: 72,
    height: 72,
    alignItems: "center",
    justifyContent: "flex-end",
    overflow: "hidden",
    borderWidth: 4,
    borderRadius: 36,
    borderColor: colors.forestDeep,
    backgroundColor: colors.pineapple,
  },
  pressed: { opacity: 0.85 },
});
