import { router } from "expo-router";
import { useRef } from "react";
import { StyleSheet, Text, View, type TextInput } from "react-native";

import { AuthLink } from "@/components/auth/AuthLink";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { StepHeader } from "@/components/auth/StepHeader";
import { Button } from "@/components/Button";
import { Checkbox } from "@/components/Checkbox";
import { TextField } from "@/components/TextField";
import { useSignUp } from "@/hooks/useSignUp";
import { NAME_MAX_LENGTH } from "@/models/account";
import { colors, fonts } from "@/theme";

export default function SignUpScreen() {
  const form = useSignUp(() => router.push("/verify"));
  const emailField = useRef<TextInput>(null);

  const logIn = () =>
    router.push({ pathname: "/log-in", params: form.hasAccount ? { email: form.email } : {} });

  return (
    <AuthScreen
      header={<StepHeader step={1} />}
      footer={
        <>
          <Button label="Continue" busy={form.isSending} onPress={form.submit} />
          <AuthLink question="Already have one?" action="Log in" onPress={logIn} />
        </>
      }
    >
      <View style={styles.intro}>
        <Text style={styles.title} accessibilityRole="header">
          Create your account
        </Text>
        <Text style={styles.text}>
          We only use your email to sign you in and sync groups with friends.
        </Text>
      </View>

      <View style={styles.form}>
        <TextField
          label="Name"
          value={form.name}
          onChangeText={form.setName}
          error={form.errors.name}
          placeholder="What should I call you?"
          autoComplete="name"
          textContentType="name"
          autoCapitalize="words"
          maxLength={NAME_MAX_LENGTH}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => emailField.current?.focus()}
        />
        <TextField
          ref={emailField}
          label="Email"
          value={form.email}
          onChangeText={form.setEmail}
          error={form.errors.email}
          placeholder="you@example.com"
          autoComplete="email"
          textContentType="emailAddress"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={form.submit}
        />
        <Checkbox
          label="Send me a weekly spending summary by email"
          checked={form.weeklySummary}
          onChange={form.setWeeklySummary}
        />
      </View>

      {form.errors.form ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {form.errors.form}
        </Text>
      ) : (
        <Text style={styles.next}>
          Next we&apos;ll send you a code to confirm the email, then you&apos;ll set a password.
        </Text>
      )}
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
  form: { gap: 16 },
  next: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.textMuted },
  error: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 19, color: colors.blushSoft },
});
