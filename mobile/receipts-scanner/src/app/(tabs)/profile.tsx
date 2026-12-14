import { router, useFocusEffect } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { BudgetSheet } from "@/components/dashboard/BudgetSheet";
import { Icon } from "@/components/Icon";
import { CurrencySheet } from "@/components/profile/CurrencySheet";
import { PersonalInfoSheet } from "@/components/profile/PersonalInfoSheet";
import { SettingsCard, SettingsRow, SettingsSwitch } from "@/components/profile/SettingsCard";
import { useExport } from "@/hooks/useExport";
import { useProfile } from "@/hooks/useProfile";
import { colors, fonts } from "@/theme";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<"info" | "budget" | "currency" | null>(null);
  const profile = useProfile();
  const { isExporting, notice, exportReceipts } = useExport();
  useFocusEffect(profile.refresh);

  return (
    <>
      <ScrollView
        // A margin, so that nothing scrolls behind the clock.
        style={{ marginTop: insets.top }}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title} accessibilityRole="header">
          Profile
        </Text>

        <Card style={styles.account}>
          <View style={styles.avatar}>
            <Text style={styles.initial}>{profile.initial}</Text>
          </View>
          <View style={styles.identity}>
            <Text style={styles.name} numberOfLines={1}>
              {profile.name}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {profile.email}
            </Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Signed in with email</Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            onPress={() => setSheet("info")}
            style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
          >
            <Icon name="edit" size={18} color={colors.cream} />
          </Pressable>
        </Card>

        <View style={styles.stats}>
          <Stat
            value={String(profile.receiptCount)}
            label={profile.receiptCount === 1 ? "receipt saved" : "receipts saved"}
          />
          <Stat value={profile.memberSince} label="member since" />
        </View>

        <SettingsCard title="Preferences">
          <SettingsRow
            label="Monthly budget"
            value={profile.budget}
            onPress={() => setSheet("budget")}
          />
          <SettingsRow
            label="Currency"
            value={profile.currencyCode}
            onPress={() => setSheet("currency")}
          />
          <SettingsSwitch
            label="Tips from Pina"
            hint="Insights on the dashboard"
            isOn={profile.areTipsOn}
            onChange={profile.setTips}
          />
        </SettingsCard>

        <SettingsCard title="Your data">
          <SettingsRow
            label="Export all receipts (CSV)"
            icon="download"
            disabled={isExporting}
            onPress={exportReceipts}
          />
          <SettingsRow label="Help and feedback" onPress={profile.openHelp} />
        </SettingsCard>
        {notice && (
          <Text style={styles.notice} accessibilityLiveRegion="polite">
            {notice}
          </Text>
        )}

        <View style={styles.leave}>
          <Button label="Log out" variant="outline" icon="logOut" onPress={profile.logOut} />
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/delete-account")}
            style={({ pressed }) => [styles.delete, pressed && styles.pressed]}
          >
            <Text style={styles.deleteText}>Delete account</Text>
          </Pressable>
          <Text style={styles.version}>Version {profile.version}</Text>
        </View>
      </ScrollView>

      {/* Outside the ScrollView, which would spend the first tap on closing the keyboard. */}
      {sheet === "info" && (
        <PersonalInfoSheet
          name={profile.name}
          email={profile.email}
          onChange={profile.setName}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === "budget" && (
        <BudgetSheet
          budgetMinor={profile.budgetMinor}
          onChange={profile.setBudget}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === "currency" && (
        <CurrencySheet
          selected={profile.currencyCode}
          onSelect={profile.setCurrency}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingTop: 20, paddingHorizontal: 18, paddingBottom: 48 },
  title: { fontFamily: fonts.displayHeavy, fontSize: 22, color: colors.cream },
  account: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 18,
    borderRadius: 26,
  },
  avatar: {
    width: 60,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 30,
    backgroundColor: colors.pineapple,
  },
  initial: { fontFamily: fonts.displayHeavy, fontSize: 24, color: colors.ink },
  identity: { flex: 1, gap: 4 },
  name: { fontFamily: fonts.bold, fontSize: 17, color: colors.cream },
  email: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSoft },
  badge: {
    alignSelf: "flex-start",
    height: 24,
    justifyContent: "center",
    marginTop: 2,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: colors.forest,
  },
  badgeText: { fontFamily: fonts.bold, fontSize: 11, color: colors.textSoft },
  edit: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: colors.forest,
  },
  pressed: { opacity: 0.6 },
  stats: { flexDirection: "row", gap: 8 },
  stat: { flex: 1, gap: 4, padding: 12, borderRadius: 18, backgroundColor: colors.moss },
  statValue: { fontFamily: fonts.display, fontSize: 18, color: colors.cream },
  statLabel: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textMuted },
  notice: {
    marginTop: -8,
    fontFamily: fonts.bold,
    fontSize: 13,
    textAlign: "center",
    color: colors.blushSoft,
  },
  leave: { gap: 12, marginTop: 4 },
  delete: { height: 48, alignItems: "center", justifyContent: "center" },
  deleteText: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.blushSoft },
  version: {
    fontFamily: fonts.regular,
    fontSize: 11,
    textAlign: "center",
    color: colors.textMuted,
  },
});
