import { Redirect, router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { AuthScreen } from "@/components/auth/AuthScreen";
import { CodeBoxes } from "@/components/auth/CodeBoxes";
import { StepHeader } from "@/components/auth/StepHeader";
import { Button } from "@/components/Button";
import { Pina } from "@/components/pina/Pina";
import { PinaBubble } from "@/components/pina/PinaBubble";
import { useVerifyEmail } from "@/hooks/useVerifyEmail";
import { colors, fonts } from "@/theme";

/** 42 as "0:42". */
const minutes = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default function VerifyScreen() {
  const verify = useVerifyEmail(() => router.push("/password"));

  if (!verify.email) return <Redirect href="/sign-up" />;

  return (
    <AuthScreen
      header={<StepHeader step={2} />}
      footer={
        <>
          <Button
            label="Verify"
            busy={verify.isChecking}
            disabled={!verify.canVerify}
            onPress={verify.verify}
          />
          <Button
            label="Open mail app"
            variant="ghost"
            onPress={verify.openMail}
          />
        </>
      }
    >
      <View style={styles.pina}>
        <Pina mood={verify.pinaMessage.mood} size={84} />
        <PinaBubble text={verify.pinaMessage.text} style={styles.bubble} />
      </View>

      <View style={styles.intro}>
        <Text style={styles.title} accessibilityRole="header">
          Check your email
        </Text>
        <Text style={styles.text}>
          Enter the code we sent to{" "}
          <Text style={styles.email}>{verify.email}</Text>.{" "}
          <Text
            style={styles.link}
            accessibilityRole="link"
            onPress={() => router.back()}
          >
            Change
          </Text>
        </Text>
      </View>

      <View style={styles.code}>
        <CodeBoxes
          value={verify.code}
          onChange={verify.changeCode}
          wrong={verify.isWrong}
          autoFocus
        />
        {verify.resendIn > 0 ? (
          <Text style={styles.resend}>
            Didn&apos;t get it? You can resend in {minutes(verify.resendIn)}
          </Text>
        ) : (
          <Pressable
            accessibilityRole="button"
            disabled={verify.isResending}
            hitSlop={8}
            onPress={verify.resend}
            style={({ pressed }) => [
              styles.resendButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.resend}>
              Didn&apos;t get it?{" "}
              <Text style={styles.link}>
                {verify.isResending ? "Sending…" : "Send a new code"}
              </Text>
            </Text>
          </Pressable>
        )}
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  pina: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  bubble: { flex: 1, marginBottom: 30 },
  intro: { gap: 8 },
  title: {
    fontFamily: fonts.displayHeavy,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: colors.cream,
  },
  text: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.textSoft,
  },
  email: { fontFamily: fonts.bold, color: colors.cream },
  link: { fontFamily: fonts.extrabold, color: colors.pineapple },
  code: { gap: 12 },
  resend: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
  resendButton: {
    alignSelf: "flex-start",
    minHeight: 32,
    justifyContent: "center",
  },
  pressed: { opacity: 0.6 },
});
