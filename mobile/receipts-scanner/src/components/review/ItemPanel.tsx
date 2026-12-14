import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "@/components/Button";
import { formatAmount, parseMoneyInput } from "@/models/money";
import { SYNCED_NAME_MAX_LENGTH } from "@/models/sync";
import { colors, fonts } from "@/theme";

/** An amount as the user would type it, without thousands separators. */
export const editableAmount = (minor: number) =>
  minor === 0 ? "" : formatAmount(minor).replace(/,/g, "");

type AskProps = {
  name: string;
  totalMinor: number;
  onConfirm: (totalMinor: number) => void;
  /** Absent when there is no photo to show. */
  onShowPhoto?: () => void;
};

/** A line Pina is not sure about: confirm the price, or type the right one. */
export function AskPanel({ name, totalMinor, onConfirm, onShowPhoto }: AskProps) {
  const [price, setPrice] = useState(editableAmount(totalMinor));
  const value = parseMoneyInput(price);

  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <Text style={styles.name}>{name}</Text>
        <PriceInput label={`Price of ${name}`} value={price} onChange={setPrice} />
      </View>
      <View style={styles.row}>
        <Button
          size="sm"
          label={value === null ? "Yes" : `Yes, ${formatAmount(value)}`}
          disabled={value === null}
          style={styles.grow}
          onPress={() => value !== null && onConfirm(value)}
        />
        {onShowPhoto && (
          <Button
            size="sm"
            variant="outline"
            label="Show the photo"
            style={styles.grow}
            onPress={onShowPhoto}
          />
        )}
      </View>
    </View>
  );
}

type EditProps = {
  name: string;
  totalMinor: number;
  onChange: (changes: { name: string; totalMinor: number }) => void;
  onRemove: () => void;
};

/** A line the user tapped. */
export function EditPanel({ name, totalMinor, onChange, onRemove }: EditProps) {
  const [newName, setNewName] = useState(name);
  const [price, setPrice] = useState(editableAmount(totalMinor));
  const value = parseMoneyInput(price);
  const isValid = newName.trim() !== "" && value !== null;

  return (
    <View style={styles.panel}>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="Item name"
          autoFocus={name === ""}
          placeholder="What was it?"
          maxLength={SYNCED_NAME_MAX_LENGTH}
          placeholderTextColor={colors.placeholder}
          selectionColor={colors.pineapple}
          style={styles.nameInput}
          value={newName}
          onChangeText={setNewName}
        />
        <PriceInput label="Item price" value={price} onChange={setPrice} />
      </View>
      <View style={styles.row}>
        <Button
          size="sm"
          label="Done"
          disabled={!isValid}
          style={styles.grow}
          onPress={() => isValid && onChange({ name: newName.trim(), totalMinor: value })}
        />
        <Button size="sm" variant="outline" label="Remove" style={styles.grow} onPress={onRemove} />
      </View>
    </View>
  );
}

type PriceProps = { label: string; value: string; onChange: (text: string) => void };

export function PriceInput({ label, value, onChange }: PriceProps) {
  return (
    <TextInput
      accessibilityLabel={label}
      keyboardType="decimal-pad"
      placeholder="0.00"
      placeholderTextColor={colors.placeholder}
      selectTextOnFocus
      selectionColor={colors.leaf}
      style={styles.price}
      value={value}
      onChangeText={onChange}
    />
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: 10,
    marginVertical: 6,
    marginHorizontal: -8,
    padding: 12,
    borderWidth: 2,
    borderRadius: 16,
    borderColor: colors.pineapple,
    backgroundColor: colors.forest,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  grow: { flex: 1 },
  name: { flex: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.cream },
  nameInput: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 0,
    borderRadius: 12,
    backgroundColor: colors.moss,
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.cream,
  },
  price: {
    width: 92,
    height: 44,
    paddingHorizontal: 10,
    paddingVertical: 0,
    borderRadius: 12,
    backgroundColor: colors.cream,
    textAlign: "right",
    fontFamily: fonts.extrabold,
    fontSize: 15,
    fontVariant: ["tabular-nums"],
    color: colors.ink,
  },
});
