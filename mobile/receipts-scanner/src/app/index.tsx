import { router, useFocusEffect } from "expo-router";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Pina } from "@/components/pina/Pina";
import { colors, fonts, radii } from "@/theme";
import { useHomeViewModel } from "@/viewmodels/useHomeViewModel";

const openReceipt = (id: string) => router.push({ pathname: "/receipt/[id]", params: { id } });

/** A plain list, until the dashboard of phase 2. */
export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { receipts, unfinished, refresh, addByHand } = useHomeViewModel();
  useFocusEffect(refresh);

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + 16 }]}>
      <FlatList
        data={receipts}
        keyExtractor={(receipt) => receipt.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Receipts</Text>
            {unfinished.length > 0 && (
              <Pressable
                accessibilityRole="button"
                onPress={() => openReceipt(unfinished[0])}
                style={styles.unfinished}
              >
                <Text style={styles.unfinishedText}>
                  {unfinished.length === 1
                    ? "1 receipt is waiting for you"
                    : `${unfinished.length} receipts are waiting for you`}
                </Text>
                <Text style={styles.unfinishedText}>Finish</Text>
              </Pressable>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Pina mood="happy" size={140} />
            <Text style={styles.emptyText}>
              Scan your first receipt and I&apos;ll read it for you.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => openReceipt(item.id)}
            style={styles.row}
          >
            <View style={styles.rowText}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.rowSubtitle}>{item.subtitle}</Text>
            </View>
            <Text style={styles.rowTotal}>{item.total}</Text>
          </Pressable>
        )}
      />
      <View style={styles.actions}>
        <Button
          label="Add by hand"
          variant="outline"
          style={styles.add}
          onPress={() => openReceipt(addByHand())}
        />
        <Button label="Scan" style={styles.scan} onPress={() => router.push("/scan")} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.forest },
  list: { flexGrow: 1, padding: 20, gap: 10 },
  header: { gap: 16, paddingBottom: 8 },
  title: { fontFamily: fonts.displayHeavy, fontSize: 28, color: colors.cream },
  unfinished: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    padding: 16,
    borderRadius: radii.lg,
    backgroundColor: colors.cream,
  },
  unfinishedText: { fontFamily: fonts.extrabold, fontSize: 14, color: colors.ink },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  emptyText: {
    maxWidth: 240,
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
    color: colors.textSoft,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: radii.lg,
    backgroundColor: colors.moss,
  },
  rowText: { flex: 1 },
  rowTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.cream },
  rowSubtitle: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  rowTotal: {
    fontFamily: fonts.extrabold,
    fontSize: 15,
    fontVariant: ["tabular-nums"],
    color: colors.cream,
  },
  actions: { flexDirection: "row", gap: 8, paddingHorizontal: 20 },
  add: { flex: 1 },
  scan: { flex: 1.6 },
});
