import { Children, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon, type IconName } from "@/components/Icon";
import { colors, fonts } from "@/theme";

/** A titled card of settings, with a line between them. */
export function SettingsCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.title} accessibilityRole="header">
        {title.toUpperCase()}
      </Text>
      <View style={styles.card}>
        {Children.map(children, (child, i) => (
          <View style={i > 0 && styles.divided}>{child}</View>
        ))}
      </View>
    </View>
  );
}

type RowProps = {
  label: string;
  /** What it is set to now. */
  value?: string;
  icon?: IconName;
  disabled?: boolean;
  onPress: () => void;
};

export function SettingsRow({ label, value, icon = "forward", disabled, onPress }: RowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, (pressed || disabled) && styles.dimmed]}
    >
      <Text style={[styles.label, styles.grow]}>{label}</Text>
      {value && <Text style={styles.value}>{value}</Text>}
      <Icon name={icon} size={16} color={colors.textMuted} />
    </Pressable>
  );
}

type SwitchProps = {
  label: string;
  hint: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
};

export function SettingsSwitch({ label, hint, isOn, onChange }: SwitchProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: isOn }}
      onPress={() => onChange(!isOn)}
      style={styles.row}
    >
      <View style={[styles.grow, styles.texts]}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <View style={[styles.track, isOn && styles.trackOn]}>
        <View style={styles.thumb} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  title: {
    marginHorizontal: 4,
    fontFamily: fonts.extrabold,
    fontSize: 12,
    letterSpacing: 0.96,
    color: colors.textMuted,
  },
  card: { overflow: "hidden", borderRadius: 22, backgroundColor: colors.moss },
  divided: { borderTopWidth: 1, borderTopColor: colors.mossLine },
  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  dimmed: { opacity: 0.6 },
  grow: { flex: 1 },
  texts: { gap: 2 },
  label: { fontFamily: fonts.semibold, fontSize: 15, color: colors.cream },
  value: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  hint: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.textMuted },
  track: {
    width: 52,
    height: 32,
    alignItems: "flex-start",
    padding: 3,
    borderRadius: 16,
    backgroundColor: colors.mossOutline,
  },
  trackOn: { alignItems: "flex-end", backgroundColor: colors.leaf },
  thumb: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.cream },
});
