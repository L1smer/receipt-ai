import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Pina } from "@/components/pina/Pina";
import { colors, fonts } from "@/theme";
import { fontAssets } from "@/theme/fontAssets";
import { useAppStart } from "@/hooks/useAppStart";
import { useSession } from "@/hooks/useSession";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const database = useAppStart();
  const isSignedIn = useSession() === "signedIn";
  // A missing font falls back to the system one, which beats a stuck splash screen.
  const isReady = (fontsLoaded || fontError !== null) && database !== "starting";

  useEffect(() => {
    if (isReady) SplashScreen.hideAsync();
  }, [isReady]);

  if (!isReady) return null;

  if (database === "failed") {
    return (
      <View style={styles.failed}>
        <Pina mood="worried" size={140} />
        <Text style={styles.failedText}>
          Your receipts could not be opened. Please close the app and try again.
        </Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.forest } }}
      >
        <Stack.Protected guard={isSignedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="scan" options={{ animation: "slide_from_bottom" }} />
          <Stack.Screen name="receipts" />
          {/* Leaving a receipt asks what to do with it, so a swipe must not skip that. */}
          <Stack.Screen name="receipt/[id]" options={{ gestureEnabled: false }} />
          <Stack.Screen
            name="receipt/saved"
            options={{ gestureEnabled: false, animation: "fade" }}
          />
          {/* Developer tool, only in development builds (dev menu). */}
          <Stack.Screen name="dev/ocr-export" />
        </Stack.Protected>
        {/* Until someone signs in, these are the only screens. */}
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="(auth)" options={{ animation: "fade" }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  failed: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    padding: 32,
    backgroundColor: colors.forest,
  },
  failedText: { fontFamily: fonts.bold, fontSize: 16, color: colors.cream, textAlign: "center" },
});
