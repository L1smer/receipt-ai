import { router, useLocalSearchParams } from "expo-router";
import { useRef } from "react";
import { Pressable, StyleSheet, Text, View, type TextInput } from "react-native";

import { AuthLink } from "@/components/auth/AuthLink";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { OrDivider } from "@/components/auth/OrDivider";
import { SocialButton } from "@/components/auth/SocialButton";
import { StepHeader } from "@/components/auth/StepHeader";
import { Button } from "@/components/Button";
import { PasswordField } from "@/components/PasswordField";
import { Pina } from "@/components/pina/Pina";
import { TextField } from "@/components/TextField";
import { useLogIn } from "@/hooks/useLogIn";
import { PASSWORD_MAX_LENGTH } from "@/models/password";
import { colors, fonts } from "@/theme";

export default function LogInScreen() {
  // Sign-up passes the email when it found an account for it.
  const params = useLocalSearchParams<{ email?: string }>();
  const form = useLogIn(params.email);
  const passwordField = useRef<TextInput>(null);

  return (
    <AuthScreen
      header={<StepHeader />}
      footer={
        <>
          <Button
            label="Log in"
            busy={form.isLoggingIn}
            disabled={!form.canLogIn}
            onPress={form.logIn}
          />
          <AuthLink
            question="New here?"
            action="Create an account"
            onPress={() => router.dismissTo("/sign-up")}
          />
        </>
      }
    >
      <View style={styles.intro}>
        <View style={styles.introText}>
          <Text style={styles.title} accessibilityRole="header">
            Welcome back
          </Text>
          <Text style={styles.text}>Your receipts are waiting where you left them.</Text>
        </View>
        <Pina mood={form.error ? "worried" : "happy"} size={72} />
      </View>

      <View style={styles.social}>
        <SocialButton
          provider="google"
          label="Google"
          size="sm"
          style={styles.half}
          onPress={() => form.continueWith("Google")}
        />
        <SocialButton
          provider="apple"
          label="Apple"
          size="sm"
          style={styles.half}
          onPress={() => form.continueWith("Apple")}
        />
      </View>

      <OrDivider label="or with email" />

      <View style={styles.form}>
        <TextField
          label="Email"
          value={form.email}
          onChangeText={form.setEmail}
          placeholder="you@example.com"
          autoComplete="email"
          textContentType="emailAddress"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus={!params.email}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordField.current?.focus()}
        />
        <PasswordField
          ref={passwordField}
          label="Password"
          value={form.password}
          onChangeText={form.setPassword}
          error={form.error}
          placeholder="Your password"
          autoComplete="current-password"
          textContentType="password"
          maxLength={PASSWORD_MAX_LENGTH}
          autoFocus={Boolean(params.email)}
          returnKeyType="go"
          onSubmitEditing={form.logIn}
          labelAccessory={
            <Pressable accessibilityRole="button" hitSlop={10} onPress={form.forgotPassword}>
              <Text style={styles.forgot}>Forgot?</Text>
            </Pressable>
          }
        />
      </View>

      {form.notice ? (
        <Text style={styles.notice} accessibilityLiveRegion="polite">
          {form.notice}
        </Text>
      ) : null}
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  intro: { flexDirection: "row", alignItems: "center", gap: 12 },
  introText: { flex: 1, gap: 8 },
  title: {
    fontFamily: fonts.displayHeavy,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: colors.cream,
  },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.textSoft },
  social: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  form: { gap: 16 },
  forgot: { fontFamily: fonts.extrabold, fontSize: 13, color: colors.pineapple },
  notice: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 19, color: colors.textSoft },
});
