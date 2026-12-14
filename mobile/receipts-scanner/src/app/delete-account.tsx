import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { AuthScreen } from "@/components/auth/AuthScreen";
import { StepHeader } from "@/components/auth/StepHeader";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Pina } from "@/components/pina/Pina";
import { PinaBubble } from "@/components/pina/PinaBubble";
import { TextField } from "@/components/TextField";
import { DELETE_WORD } from "@/hooks/profile";
import { useDeleteAccount } from "@/hooks/useDeleteAccount";
import { useExport } from "@/hooks/useExport";
import { colors, fonts } from "@/theme";

export default function DeleteAccountScreen() {
  const form = useDeleteAccount();
  const { isExporting, notice, exportReceipts } = useExport();

  return (
    <AuthScreen
      header={<StepHeader />}
      footer={
        <>
          {/* Here rather than under the field, where the keyboard would leave no room for it. */}
          {form.error && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {form.error}
            </Text>
          )}
          <Button
            label="Delete account forever"
            variant="danger"
            disabled={!form.canDelete}
            busy={form.isDeleting}
            onPress={form.deleteAccount}
          />
          <Button
            label="Keep my account"
            variant="ghost"
            disabled={form.isDeleting}
            onPress={() => router.back()}
          />
        </>
      }
    >
      <View style={styles.pina}>
        <Pina mood="worried" size={80} />
        <PinaBubble
          text="Leaving already? I'll miss reading your receipts."
          style={styles.bubble}
        />
      </View>

      <View style={styles.intro}>
        <Text style={styles.title} accessibilityRole="header">
          Delete your account?
        </Text>
        <Text style={styles.text}>This can’t be undone. We will permanently delete:</Text>
      </View>

      <Card style={styles.lost}>
        <Lost label="Receipts and photos" value={String(form.receiptCount)} />
        <Lost
          label="Reports and budgets"
          value={form.monthCount === 1 ? "1 month" : `${form.monthCount} months`}
          isLast
        />
      </Card>

      <View style={styles.export}>
        <Button
          label="Export my data first"
          variant="outline"
          busy={isExporting}
          disabled={form.isDeleting}
          style={styles.exportButton}
          onPress={exportReceipts}
        />
        {notice && <Text style={styles.error}>{notice}</Text>}
      </View>

      <TextField
        label={`Type ${DELETE_WORD} to confirm`}
        placeholder={DELETE_WORD}
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect={false}
        editable={!form.isDeleting}
        value={form.typed}
        onChangeText={form.setTyped}
        style={[styles.confirm, form.canDelete && styles.confirmed]}
      />
    </AuthScreen>
  );
}

function Lost({ label, value, isLast }: { label: string; value: string; isLast?: boolean }) {
  return (
    <View style={[styles.row, !isLast && styles.divided]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pina: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  bubble: { flex: 1, marginBottom: 28 },
  intro: { gap: 8 },
  title: {
    fontFamily: fonts.displayHeavy,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.5,
    color: colors.cream,
  },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.textSoft },
  lost: { paddingVertical: 6, borderRadius: 22 },
  row: { flexDirection: "row", gap: 12, paddingVertical: 12 },
  divided: { borderBottomWidth: 1, borderBottomColor: colors.mossLine },
  rowLabel: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, color: colors.cream },
  rowValue: { fontFamily: fonts.bold, fontSize: 14, color: colors.cream },
  export: { gap: 8 },
  exportButton: { minHeight: 48, borderColor: colors.mossOutline },
  error: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 17, color: colors.blushSoft },
  confirm: { fontFamily: fonts.bold, letterSpacing: 1.28 },
  confirmed: { borderColor: colors.danger },
});
