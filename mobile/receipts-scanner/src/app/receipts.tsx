import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Card } from "@/components/Card";
import { IconButton } from "@/components/IconButton";
import { ReceiptRow } from "@/components/ReceiptRow";
import { colors, fonts } from "@/theme";
import { useReceiptListViewModel, type ReceiptListFilter } from "@/viewmodels/useReceiptListViewModel";

/** All receipts, or those of one category or period. */
export default function ReceiptsScreen() {
  const insets = useSafeAreaInsets();
  const filter = useLocalSearchParams<ReceiptListFilter>();
  const { title, months, refresh } = useReceiptListViewModel(filter);
  useFocusEffect(refresh);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <IconButton icon="back" label="Back" onPress={() => router.back()} />
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 20 }]}>
        {months.length === 0 && <Text style={styles.month}>No receipts here.</Text>}
        {months.map((month) => (
          <View key={month.title} style={styles.group}>
            <Text style={styles.month}>{month.title}</Text>
            <Card style={styles.card}>
              {month.data.map((receipt, i) => (
                <ReceiptRow key={receipt.id} {...receipt} isLast={i === month.data.length - 1} />
              ))}
            </Card>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.forest },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 8,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 18, color: colors.cream },
  content: { gap: 18, paddingTop: 12, paddingHorizontal: 16 },
  group: { gap: 8 },
  month: { fontFamily: fonts.bold, fontSize: 13, color: colors.textMuted },
  card: { paddingVertical: 4, paddingHorizontal: 18, borderRadius: 26 },
});
