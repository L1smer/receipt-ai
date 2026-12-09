import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { BackHandler, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Pina } from "@/components/pina/Pina";
import { colors, fonts } from "@/theme";
import { useSavedViewModel } from "@/viewmodels/useSavedViewModel";

const goHome = () => router.dismissTo("/");

const confetti = [
  { left: "12%", top: 120, width: 12, height: 12, borderRadius: 3, color: colors.pineapple, turn: "20deg" },
  { left: "82%", top: 96, width: 10, height: 18, borderRadius: 3, color: colors.leaf, turn: "-30deg" },
  { left: "78%", top: 290, width: 12, height: 12, borderRadius: 6, color: colors.blush, turn: "0deg" },
  { left: "18%", top: 300, width: 8, height: 16, borderRadius: 3, color: colors.cream, turn: "40deg" },
  { left: "46%", top: 70, width: 10, height: 10, borderRadius: 5, color: colors.mint, turn: "0deg" },
] as const;

export default function SavedScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const summary = useSavedViewModel(id);

  // Back would return to a receipt that is already done.
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      goHome();
      return true;
    });
    return () => subscription.remove();
  }, []);

  if (!summary) return <Redirect href="/" />;

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + 20 }]}>
      {confetti.map(({ color, turn, ...shape }) => (
        <View
          key={shape.left}
          style={[styles.confetti, shape, { backgroundColor: color, transform: [{ rotate: turn }] }]}
        />
      ))}

      <View style={styles.celebration}>
        <Pina mood="celebrate" size={180} glow />
        <Text style={styles.title}>Saved!</Text>
        <Text style={styles.text}>{summary.text}</Text>
        <View style={styles.tiles}>
          <Tile caption={summary.categoryCaption} value={summary.categoryTotal} />
          <Tile caption="Receipts saved" value={summary.receiptCount} />
        </View>
      </View>

      <Button label="Done" onPress={goHome} />
    </View>
  );
}

function Tile({ caption, value }: { caption: string; value: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.caption}>{caption}</Text>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 32, backgroundColor: colors.forest },
  confetti: { position: "absolute" },
  celebration: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  title: { marginTop: 10, fontFamily: fonts.displayHeavy, fontSize: 28, color: colors.cream },
  text: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 23,
    textAlign: "center",
    color: colors.textSoft,
  },
  tiles: { flexDirection: "row", alignSelf: "stretch", gap: 10, marginTop: 14 },
  tile: { flex: 1, gap: 4, padding: 14, borderRadius: 20, backgroundColor: colors.moss },
  caption: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },
  value: { fontFamily: fonts.display, fontSize: 18, color: colors.cream },
});
