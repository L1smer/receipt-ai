import { StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import type { checkPassword } from "@/models/password";
import { colors, fonts } from "@/theme";

type Rule = ReturnType<typeof checkPassword>[number];

/** A tile per rule: green with a tick once the password meets it, dashed until then. */
export function PasswordTiles({ rules }: { rules: Rule[] }) {
  return (
    <View style={styles.section}>
      <Text style={styles.title}>A secure password must contain:</Text>
      <View style={styles.row}>
        {rules.map((rule) => (
          <View
            key={rule.key}
            accessible
            accessibilityLabel={`${rule.spoken}, ${rule.met ? "done" : "not yet"}`}
            style={[styles.tile, rule.met ? styles.met : styles.unmet]}
          >
            {rule.met && (
              <View style={styles.tick}>
                <Icon name="check" color={colors.forest} size={10} strokeWidth={4} />
              </View>
            )}
            <Text style={[styles.glyph, !rule.met && styles.muted]}>{rule.glyph}</Text>
            <Text
              style={[styles.label, rule.met ? styles.labelMet : styles.muted]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {rule.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  title: { fontFamily: fonts.bold, fontSize: 14, color: colors.cream },
  row: { flexDirection: "row", gap: 6 },
  tile: {
    flex: 1,
    height: 76,
    paddingHorizontal: 2,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  // Solid said out loud: Android keeps a dashed border once a view had one.
  met: { borderStyle: "solid", borderColor: colors.leaf, backgroundColor: colors.mossLine },
  unmet: { borderStyle: "dashed", borderColor: colors.mossOutline },
  tick: {
    position: "absolute",
    top: 5,
    right: 5,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.leaf,
    alignItems: "center",
    justifyContent: "center",
  },
  glyph: { fontFamily: fonts.display, fontSize: 15, color: colors.cream },
  label: { fontFamily: fonts.semibold, fontSize: 11 },
  labelMet: { fontFamily: fonts.bold, color: colors.mint },
  muted: { color: colors.textMuted },
});
