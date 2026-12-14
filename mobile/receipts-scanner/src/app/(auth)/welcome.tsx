import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthLink } from "@/components/auth/AuthLink";
import { OrDivider } from "@/components/auth/OrDivider";
import { SocialButton } from "@/components/auth/SocialButton";
import { Button } from "@/components/Button";
import { Pina } from "@/components/pina/Pina";
import { PinaBubble } from "@/components/pina/PinaBubble";
import { useWelcome } from "@/hooks/useWelcome";
import { colors, fonts } from "@/theme";

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const welcome = useWelcome();

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.hero}>
        <PinaBubble text={welcome.message.text} style={styles.bubble} />
        <Pina mood={welcome.message.mood} size={170} />
        <Text style={styles.title} accessibilityRole="header">
          Every receipt,{"\n"}sorted.
        </Text>
        <Text style={styles.subtitle}>
          Scan, track and split your spending.{"\n"}Your photos never leave the phone.
        </Text>
      </View>

      <View style={styles.actions}>
        <SocialButton
          provider="google"
          label="Continue with Google"
          onPress={() => welcome.continueWith("Google")}
        />
        <SocialButton
          provider="apple"
          label="Continue with Apple"
          onPress={() => welcome.continueWith("Apple")}
        />
        <OrDivider />
        <Button label="Sign up with email" icon="mail" onPress={() => router.push("/sign-up")} />
      </View>

      <View style={styles.footer}>
        <AuthLink
          question="Already have an account?"
          action="Log in"
          onPress={() => router.push("/log-in")}
        />
        <Text style={styles.legal}>
          By continuing you agree to the <Text style={styles.legalLink}>Terms</Text> and{" "}
          <Text style={styles.legalLink}>Privacy Policy</Text>.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.forest },
  hero: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingTop: 24,
    paddingHorizontal: 28,
  },
  // Above Pina and to the right, the square corner towards the leaves.
  bubble: { alignSelf: "flex-end", maxWidth: 260, marginRight: -8, marginBottom: 4 },
  title: {
    marginTop: 12,
    fontFamily: fonts.displayHeavy,
    fontSize: 30,
    lineHeight: 35,
    letterSpacing: -0.6,
    textAlign: "center",
    color: colors.cream,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    color: colors.textSoft,
  },
  actions: { gap: 10, paddingTop: 24, paddingHorizontal: 20, paddingBottom: 12 },
  footer: { alignItems: "center", gap: 10, paddingTop: 6, paddingHorizontal: 28, paddingBottom: 24 },
  legal: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    color: colors.textMuted,
  },
  legalLink: { color: colors.textSoft, textDecorationLine: "underline" },
});
