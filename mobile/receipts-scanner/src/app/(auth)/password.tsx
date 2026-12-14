import { Redirect, router } from "expo-router";
import { useRef } from "react";
import { StyleSheet, Text, View, type TextInput } from "react-native";

import { AuthLink } from "@/components/auth/AuthLink";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { PasswordTiles } from "@/components/auth/PasswordTiles";
import { StepHeader } from "@/components/auth/StepHeader";
import { Button } from "@/components/Button";
import { PasswordField } from "@/components/PasswordField";
import { useCreatePassword } from "@/hooks/useCreatePassword";
import { PASSWORD_MAX_LENGTH } from "@/models/password";
import { colors, fonts } from "@/theme";

const matchText = { empty: "", same: "Passwords match", different: "Passwords don’t match yet" };

export default function PasswordScreen() {
  const form = useCreatePassword();
  const confirmField = useRef<TextInput>(null);

  const { email } = form;
  if (!email) return <Redirect href="/sign-up" />;

  return (
    <AuthScreen
      header={<StepHeader step={2} />}
      footer={
        <>
          <Button
            label="Create account"
            busy={form.isCreating}
            disabled={!form.canCreate}
            onPress={form.create}
          />
          {form.hasAccount && (
            <AuthLink
              question="Already have one?"
              action="Log in"
              onPress={() => router.push({ pathname: "/log-in", params: { email } })}
            />
          )}
        </>
      }
    >
      <View style={styles.intro}>
        <Text style={styles.title} accessibilityRole="header">
          Create a secure password
        </Text>
        <Text style={styles.text}>
          You&apos;ll use it with <Text style={styles.email}>{email}</Text> to log in.
        </Text>
      </View>

      <View style={styles.form}>
        <PasswordField
          label="Password"
          value={form.password}
          onChangeText={form.setPassword}
          placeholder="Enter password"
          autoComplete="new-password"
          textContentType="newPassword"
          maxLength={PASSWORD_MAX_LENGTH}
          autoFocus
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => confirmField.current?.focus()}
        />
        <View style={styles.confirm}>
          <PasswordField
            ref={confirmField}
            label="Confirm password"
            value={form.confirm}
            onChangeText={form.setConfirm}
            placeholder="Repeat password"
            autoComplete="new-password"
            textContentType="newPassword"
            maxLength={PASSWORD_MAX_LENGTH}
            returnKeyType="done"
            onSubmitEditing={form.create}
            style={form.match !== "empty" && styles[form.match]}
          />
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.match, form.match === "same" ? styles.matchOk : styles.matchNot]}
          >
            {matchText[form.match]}
          </Text>
        </View>
      </View>

      <PasswordTiles rules={form.rules} />

      {form.error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {form.error}
        </Text>
      ) : null}
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: 8 },
  title: {
    fontFamily: fonts.displayHeavy,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: colors.cream,
  },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.textSoft },
  email: { fontFamily: fonts.bold, color: colors.cream },
  form: { gap: 12 },
  confirm: { gap: 6 },
  same: { borderColor: colors.leaf },
  different: { borderColor: colors.blush },
  match: { minHeight: 16, fontFamily: fonts.bold, fontSize: 12 },
  matchOk: { color: colors.mint },
  matchNot: { color: colors.blushSoft },
  error: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 19, color: colors.blushSoft },
});
