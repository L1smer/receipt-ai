import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

import { colors, fonts } from "@/theme";

export function TextField({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.placeholder}
        selectionColor={colors.pineapple}
        style={styles.input}
        {...props}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { fontFamily: fonts.bold, fontSize: 13, color: colors.textSoft },
  input: {
    height: 54,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 16,
    borderColor: colors.mossOutline,
    backgroundColor: colors.moss,
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.cream,
  },
});
