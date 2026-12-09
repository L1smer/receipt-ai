import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/IconButton";
import { KeyboardSafeView } from "@/components/KeyboardSafeView";
import { Pina } from "@/components/pina/Pina";
import { PinaBubble } from "@/components/pina/PinaBubble";
import { DetailsSheet } from "@/components/review/DetailsSheet";
import { AskPanel, editableAmount, EditPanel, PriceInput } from "@/components/review/ItemPanel";
import { PhotoModal } from "@/components/review/PhotoModal";
import { formatAmount, parseMoneyInput } from "@/models/money";
import { colors, fonts } from "@/theme";
import { useReviewViewModel } from "@/viewmodels/useReviewViewModel";

export default function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const review = useReviewViewModel(id);
  // The receipt may be gone, for instance after it was discarded.
  return review ? <Review id={id} review={review} /> : <Redirect href="/" />;
}

type ReviewProps = { id: string; review: NonNullable<ReturnType<typeof useReviewViewModel>> };

function Review({ id, review }: ReviewProps) {
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<"details" | "photo" | null>(null);
  const { message, photoUri } = review;
  const showPhoto = photoUri ? () => setSheet("photo") : undefined;

  function leave() {
    if (review.isSaved) return router.back();
    if (review.isBlank) {
      review.discard();
      return router.back();
    }
    Alert.alert("Keep this receipt?", "You can finish it later from the home screen.", [
      { text: "Keep editing", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          review.discard();
          router.dismissTo("/");
        },
      },
      { text: "Finish later", onPress: () => router.dismissTo("/") },
    ]);
  }

  function confirmDelete() {
    Alert.alert("Delete this receipt?", "Its photo is deleted too. You can't undo this.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          review.discard();
          router.back();
        },
      },
    ]);
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      leave();
      return true;
    });
    return () => subscription.remove();
  });

  function save() {
    review.save();
    if (review.isSaved) router.back();
    else router.replace({ pathname: "/receipt/saved", params: { id } });
  }

  return (
    <KeyboardSafeView style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <IconButton icon="back" label="Back" onPress={leave} />
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Change the shop, date or category"
          style={styles.heading}
          onPress={() => setSheet("details")}
        >
          <Text style={styles.title} numberOfLines={1}>
            {review.title}
          </Text>
          <Text style={styles.subtitle}>{review.subtitle}</Text>
        </Pressable>
        <IconButton icon="edit" label="Edit details" onPress={() => setSheet("details")} />
        {showPhoto && <IconButton icon="image" label="Show the photo" onPress={showPhoto} />}
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {message && (
          <View style={styles.pina}>
            <Pina mood={message.mood} size={76} />
            <PinaBubble text={message.text} style={styles.bubble} />
          </View>
        )}

        <Card style={styles.items}>
          {review.items.map((item) =>
            item.id === review.openItemId ? (
              <EditPanel
                key={item.id}
                name={item.name}
                totalMinor={item.totalMinor}
                onChange={(changes) => review.changeItem(item.id, changes)}
                onRemove={() => review.removeItem(item.id)}
              />
            ) : item.id === review.askingItemId ? (
              <AskPanel
                key={item.id}
                name={item.name}
                totalMinor={item.totalMinor}
                onShowPhoto={showPhoto}
                onConfirm={(totalMinor) =>
                  review.changeItem(item.id, { name: item.name, totalMinor })
                }
              />
            ) : (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityHint="Edit this item"
                style={styles.item}
                onPress={() => review.openItem(item.id)}
              >
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemPrice}>{formatAmount(item.totalMinor)}</Text>
              </Pressable>
            ),
          )}
          <Pressable accessibilityRole="button" style={styles.add} onPress={review.addItem}>
            <Icon name="plus" size={18} color={colors.pineapple} />
            <Text style={styles.addText}>Add an item</Text>
          </Pressable>
        </Card>

        <TotalCard total={review.total} text={review.totalText} onChange={review.setTotal} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        {review.isSaved && (
          <Button label="Delete" variant="outline" style={styles.delete} onPress={confirmDelete} />
        )}
        <Button label="Save" style={styles.save} disabled={!review.canSave} onPress={save} />
      </View>

      {sheet === "details" && (
        <DetailsSheet
          storeName={review.storeName}
          date={review.date}
          categoryId={review.categoryId}
          categories={review.categories}
          currencyCode={review.currencyCode}
          onStoreName={review.setStoreName}
          onDate={review.setDate}
          onCategory={review.setCategory}
          onCurrency={review.setCurrency}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === "photo" && photoUri && (
        <PhotoModal uri={photoUri} onClose={() => setSheet(null)} />
      )}
    </KeyboardSafeView>
  );
}

type TotalProps = { total: number; text: string; onChange: (minor: number) => void };

function TotalCard({ total, text, onChange }: TotalProps) {
  // What the user is typing, or null while the total is only shown.
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft === null ? null : parseMoneyInput(draft);

  if (draft === null) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Edit the total"
        onPress={() => setDraft(editableAmount(total))}
      >
        <Card style={styles.total}>
          <Text style={styles.totalLabel}>Total with tax</Text>
          <Text style={styles.totalText}>{text}</Text>
        </Card>
      </Pressable>
    );
  }

  return (
    <Card style={styles.total}>
      <Text style={styles.totalLabel}>Total with tax</Text>
      <View style={styles.totalEdit}>
        <PriceInput label="Total" value={draft} onChange={setDraft} />
        <Button
          size="sm"
          label="Done"
          disabled={value === null}
          onPress={() => {
            if (value !== null) onChange(value);
            setDraft(null);
          }}
        />
      </View>
    </Card>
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
  heading: { flex: 1 },
  title: { fontFamily: fonts.display, fontSize: 18, color: colors.cream },
  subtitle: { fontFamily: fonts.medium, fontSize: 12, color: colors.textMuted },
  content: { gap: 12, paddingTop: 10, paddingHorizontal: 16, paddingBottom: 16 },
  pina: { flexDirection: "row", alignItems: "flex-end", gap: 4 },
  bubble: { flex: 1, marginBottom: 28 },
  items: { paddingVertical: 4 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.mossLine,
  },
  itemName: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.cream },
  itemPrice: {
    fontFamily: fonts.bold,
    fontSize: 14,
    fontVariant: ["tabular-nums"],
    color: colors.cream,
  },
  add: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 46 },
  addText: { fontFamily: fonts.bold, fontSize: 14, color: colors.pineapple },
  total: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 68,
  },
  totalLabel: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
  totalText: { fontFamily: fonts.display, fontSize: 24, color: colors.cream },
  totalEdit: { flexDirection: "row", alignItems: "center", gap: 8 },
  footer: { flexDirection: "row", gap: 8, paddingTop: 12, paddingHorizontal: 16 },
  delete: { flex: 1 },
  save: { flex: 1.6 },
});
