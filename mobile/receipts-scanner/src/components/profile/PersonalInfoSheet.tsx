import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Sheet } from "@/components/Sheet";
import { TextField } from "@/components/TextField";
import { NAME_MAX_LENGTH } from "@/models/account";
import { colors, fonts } from "@/theme";

type Props = {
  name: string;
  email: string | null;
  onChange: (name: string) => void;
  onClose: () => void;
};

/** The name can be changed. The email is what the account logs in with, so it is only shown. */
export function PersonalInfoSheet({ name, email, onChange, onClose }: Props) {
  const [text, setText] = useState(name);
  const newName = text.trim();
  const save = () => {
    if (!newName) return;
    if (newName !== name) onChange(newName);
    onClose();
  };

  return (
    <Sheet onClose={onClose}>
      <TextField
        label="Name"
        placeholder="What should I call you?"
        autoCapitalize="words"
        autoComplete="name"
        maxLength={NAME_MAX_LENGTH}
        returnKeyType="done"
        value={text}
        onChangeText={setText}
        onSubmitEditing={save}
      />
      <View style={styles.email}>
        <Text style={styles.label}>Email</Text>
        <Text style={styles.value}>{email}</Text>
      </View>
      <Button label="Save" disabled={!newName} onPress={save} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  email: { gap: 4 },
  label: { fontFamily: fonts.bold, fontSize: 13, color: colors.textSoft },
  value: { fontFamily: fonts.semibold, fontSize: 16, color: colors.cream },
});
