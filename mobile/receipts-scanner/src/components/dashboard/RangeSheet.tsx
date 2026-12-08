import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Sheet } from "@/components/Sheet";
import { formatDay } from "@/models/date";
import { colors, fonts } from "@/theme";

type Props = {
  first: Date;
  last: Date;
  onSelect: (first: Date, last: Date) => void;
  onClose: () => void;
};

/** The first and last day of a custom period. */
export function RangeSheet(props: Props) {
  const [first, setFirst] = useState(props.first);
  const [last, setLast] = useState(props.last);

  return (
    <Sheet onClose={props.onClose}>
      <View style={styles.row}>
        <Day
          label="From"
          value={first}
          onChange={(date) => {
            setFirst(date);
            if (date > last) setLast(date);
          }}
        />
        <Day
          label="To"
          value={last}
          onChange={(date) => {
            setLast(date);
            if (date < first) setFirst(date);
          }}
        />
      </View>
      <Button label="Show" onPress={() => props.onSelect(first, last)} />
    </Sheet>
  );
}

type DayProps = { label: string; value: Date; onChange: (date: Date) => void };

function Day({ label, value, onChange }: DayProps) {
  const pick = () =>
    DateTimePickerAndroid.open({
      mode: "date",
      value,
      maximumDate: new Date(),
      onChange: (event, date) => {
        if (event.type === "set" && date) onChange(date);
      },
    });

  return (
    <View style={styles.day}>
      <Text style={styles.label}>{label}</Text>
      <Button
        size="sm"
        variant="outline"
        label={`${formatDay(value)}, ${value.getFullYear()}`}
        onPress={pick}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12 },
  day: { flex: 1, gap: 8 },
  label: { fontFamily: fonts.bold, fontSize: 13, color: colors.textSoft },
});
