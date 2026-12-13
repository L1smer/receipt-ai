import { router, useFocusEffect } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card } from "@/components/Card";
import { BudgetSheet } from "@/components/dashboard/BudgetSheet";
import { CategoryBreakdown } from "@/components/dashboard/CategoryBreakdown";
import { InsightCard } from "@/components/dashboard/InsightCard";
import { PeriodPicker } from "@/components/dashboard/PeriodPicker";
import { RangeSheet } from "@/components/dashboard/RangeSheet";
import { Icon, type IconName } from "@/components/Icon";
import { Pina } from "@/components/pina/Pina";
import { ReceiptRow } from "@/components/ReceiptRow";
import { SyncNotice } from "@/components/SyncNotice";
import { addDays } from "@/models/period";
import { colors, fonts } from "@/theme";
import { useDashboard } from "@/hooks/useDashboard";
import { useDevMenu } from "@/hooks/useDevMenu";
import { useSyncStatus } from "@/hooks/useSyncStatus";

const openReceipt = (id: string) => router.push({ pathname: "/receipt/[id]", params: { id } });

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<"budget" | "range" | null>(null);
  const dashboard = useDashboard();
  const syncStatus = useSyncStatus();
  useFocusEffect(dashboard.refresh);
  useDevMenu(dashboard.refresh);

  const { period, range, budget, insight, categories, recent, unfinished } = dashboard;

  return (
    <>
      <ScrollView
        // A margin, so that nothing scrolls behind the clock.
        style={{ marginTop: insets.top }}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {syncStatus && <SyncNotice text={syncStatus} />}

        <PeriodPicker
          selected={period.kind}
          onSelect={(kind) =>
            kind === "custom" ? setSheet("range") : dashboard.showPeriod({ kind })
          }
        />

        <View style={styles.hero}>
          <Text style={styles.caption}>{dashboard.caption}</Text>
          <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
            {dashboard.total}
          </Text>
          {dashboard.otherCurrencies.length > 0 && (
            <Text style={styles.caption}>plus {dashboard.otherCurrencies.join(" and ")}</Text>
          )}
          {dashboard.showBudget && (
            <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setSheet("budget")}>
              <Text style={[styles.budget, budget?.isOver && styles.overBudget]}>
                {budget?.text ?? "Set a monthly budget"}
              </Text>
            </Pressable>
          )}
        </View>

        <View style={styles.actions}>
          <QuickAction icon="scan" label="Scan" isMain onPress={() => router.push("/scan")} />
          <QuickAction icon="plus" label="Add" onPress={() => openReceipt(dashboard.addByHand())} />
        </View>

        {unfinished.length > 0 && (
          <Pressable
            accessibilityRole="button"
            style={styles.unfinished}
            onPress={() => openReceipt(unfinished[0])}
          >
            <Text style={styles.unfinishedText}>
              {unfinished.length === 1
                ? "1 receipt is waiting for you"
                : `${unfinished.length} receipts are waiting for you`}
            </Text>
            <Text style={styles.link}>Finish</Text>
          </Pressable>
        )}

        {dashboard.isEmpty && (
          <View style={styles.empty}>
            <Pina mood="happy" size={120} />
            <Text style={styles.emptyText}>
              Scan your first receipt and I&apos;ll read it for you.
            </Text>
          </View>
        )}

        {insight && (
          <InsightCard
            message={insight.message}
            onDismiss={dashboard.dismissInsight}
            onShow={() =>
              router.push({
                pathname: "/receipts",
                params: { ...insight.range, categoryId: insight.categoryId },
              })
            }
          />
        )}

        {categories.length > 0 && (
          <CategoryBreakdown
            categories={categories}
            onSelect={(categoryId) =>
              router.push({ pathname: "/receipts", params: { ...range, categoryId } })
            }
          />
        )}

        {recent.length > 0 && (
          <Card style={styles.recent}>
            {recent.map((receipt, i) => (
              <ReceiptRow
                key={receipt.id}
                {...receipt}
                isLast={i === recent.length - 1 && !dashboard.hasMore}
              />
            ))}
            {dashboard.hasMore && (
              <Pressable
                accessibilityRole="button"
                style={styles.seeAll}
                onPress={() => router.push("/receipts")}
              >
                <Text style={styles.link}>See all receipts</Text>
              </Pressable>
            )}
          </Card>
        )}
      </ScrollView>

      {/* Outside the ScrollView, which would spend the first tap on closing the keyboard. */}
      {sheet === "budget" && (
        <BudgetSheet
          budgetMinor={dashboard.budgetMinor}
          onChange={dashboard.setBudget}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === "range" && (
        <RangeSheet
          first={period.kind === "custom" ? period.first : addDays(new Date(), -29)}
          last={period.kind === "custom" ? period.last : new Date()}
          onClose={() => setSheet(null)}
          onSelect={(first, last) => {
            dashboard.showPeriod({ kind: "custom", first, last });
            setSheet(null);
          }}
        />
      )}
    </>
  );
}

type QuickActionProps = { icon: IconName; label: string; isMain?: boolean; onPress: () => void };

function QuickAction({ icon, label, isMain = false, onPress }: QuickActionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
      onPress={onPress}
    >
      <View style={[styles.actionIcon, isMain && styles.actionIconMain]}>
        <Icon name={icon} size={22} color={isMain ? colors.forest : colors.cream} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: 18, paddingTop: 20, paddingHorizontal: 20, paddingBottom: 48 },
  hero: { alignItems: "center", gap: 6, paddingTop: 10, paddingBottom: 4 },
  caption: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
  total: {
    fontFamily: fonts.displayHeavy,
    fontSize: 44,
    lineHeight: 56,
    letterSpacing: -1.3,
    color: colors.cream,
  },
  budget: { fontFamily: fonts.bold, fontSize: 13, color: colors.mint },
  overBudget: { color: colors.blushSoft },
  actions: { flexDirection: "row", justifyContent: "center", gap: 40 },
  action: { minWidth: 64, alignItems: "center", gap: 6 },
  pressed: { opacity: 0.7 },
  actionIcon: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 26,
    backgroundColor: colors.moss,
  },
  actionIconMain: { backgroundColor: colors.pineapple },
  actionLabel: { fontFamily: fonts.bold, fontSize: 12, color: colors.cream },
  unfinished: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    padding: 18,
    borderRadius: 26,
    backgroundColor: colors.moss,
  },
  unfinishedText: { fontFamily: fonts.bold, fontSize: 14, color: colors.cream },
  link: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.pineapple },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  emptyText: {
    maxWidth: 240,
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
    color: colors.textSoft,
  },
  recent: { paddingVertical: 8, paddingHorizontal: 18, borderRadius: 26 },
  seeAll: { minHeight: 48, alignItems: "center", justifyContent: "center" },
});
