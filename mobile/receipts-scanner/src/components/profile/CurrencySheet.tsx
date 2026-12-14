import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { Sheet } from "@/components/Sheet";
import { currencyCodes } from "@/models/money";
import { colors, fonts } from "@/theme";

type Props = { selected: string; onSelect: (code: string) => void; onClose: () => void };

export function CurrencySheet({ selected, onSelect, onClose }: Props) {
  return (
    <Sheet onClose={onClose}>
      <View style={styles.group}>
        <Text style={styles.label}>Currency</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {currencyCodes.map((code) => (
            <Chip
              key={code}
              label={code}
              isSelected={code === selected}
              onPress={() => onSelect(code)}
            />
          ))}
        </View>
        <Text style={styles.hint}>
          For the dashboard, your budget and new receipts. Amounts are not converted: receipts keep
          their own currency.
        </Text>
      </View>
      <Button label="Done" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  label: { fontFamily: fonts.bold, fontSize: 13, color: colors.textSoft },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.textMuted },
});
