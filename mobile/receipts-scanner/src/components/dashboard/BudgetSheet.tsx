import { useState } from "react";

import { Button } from "@/components/Button";
import { Sheet } from "@/components/Sheet";
import { TextField } from "@/components/TextField";
import { parseMoneyInput } from "@/models/money";

type Props = {
  budgetMinor: number | null;
  /** Null removes the budget. */
  onChange: (minor: number | null) => void;
  onClose: () => void;
};

export function BudgetSheet({ budgetMinor, onChange, onClose }: Props) {
  const [text, setText] = useState(budgetMinor === null ? "" : String(budgetMinor / 100));
  const value = parseMoneyInput(text);
  const save = (minor: number | null) => {
    onChange(minor);
    onClose();
  };

  return (
    <Sheet onClose={onClose}>
      <TextField
        label="Monthly budget"
        keyboardType="decimal-pad"
        placeholder="1500"
        value={text}
        onChangeText={setText}
      />
      <Button label="Save budget" disabled={!value} onPress={() => save(value)} />
      {budgetMinor !== null && (
        <Button label="Remove budget" variant="ghost" onPress={() => save(null)} />
      )}
    </Sheet>
  );
}
