import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { KeyboardSafeView } from "@/components/KeyboardSafeView";
import { TextField } from "@/components/TextField";
import { formatDay, formatTime } from "@/models/date";
import { colors, fonts } from "@/theme";

type Props = {
  storeName: string;
  date: Date;
  categoryId: string;
  categories: readonly { id: string; label: string }[];
  currencyCode: string;
  onStoreName: (name: string) => void;
  onDate: (date: Date) => void;
  onCategory: (id: string) => void;
  onCurrency: (code: string) => void;
  onClose: () => void;
};

/** Shop, date, category and currency of a receipt. */
export function DetailsSheet(props: Props) {
  const insets = useSafeAreaInsets();

  const pick = (mode: "date" | "time") =>
    DateTimePickerAndroid.open({
      mode,
      is24Hour: true,
      value: props.date,
      maximumDate: new Date(),
      onChange: (event, date) => {
        if (event.type === "set" && date) props.onDate(date);
      },
    });

  return (
    <Modal transparent statusBarTranslucent animationType="slide" onRequestClose={props.onClose}>
      <KeyboardSafeView style={styles.container}>
        <Pressable accessibilityLabel="Close" style={styles.backdrop} onPress={props.onClose} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <TextField
            label="Shop"
            placeholder="Where was it?"
            value={props.storeName}
            onChangeText={props.onStoreName}
          />

          <View style={styles.group}>
            <Text style={styles.label}>Date and time</Text>
            <View style={styles.row}>
              <Button
                size="sm"
                variant="outline"
                label={`${formatDay(props.date)}, ${props.date.getFullYear()}`}
                style={styles.grow}
                onPress={() => pick("date")}
              />
              <Button
                size="sm"
                variant="outline"
                label={formatTime(props.date)}
                style={styles.grow}
                onPress={() => pick("time")}
              />
            </View>
          </View>

          <View style={styles.group}>
            <Text style={styles.label}>Category</Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {props.categories.map(({ id, label }) => (
                <Chip
                  key={id}
                  label={label}
                  isSelected={id === props.categoryId}
                  onPress={() => props.onCategory(id)}
                />
              ))}
            </View>
          </View>

          <View style={styles.group}>
            <Text style={styles.label}>Currency</Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {["PLN", "UAH", "EUR", "USD"].map((code) => (
                <Chip
                  key={code}
                  label={code}
                  isSelected={code === props.currencyCode}
                  onPress={() => props.onCurrency(code)}
                />
              ))}
            </View>
          </View>

          <Button label="Done" onPress={props.onClose} />
        </View>
      </KeyboardSafeView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0, 0, 0, 0.5)" },
  sheet: {
    gap: 20,
    padding: 20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.forest,
  },
  group: { gap: 8 },
  label: { fontFamily: fonts.bold, fontSize: 13, color: colors.textSoft },
  row: { flexDirection: "row", gap: 8 },
  grow: { flex: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
