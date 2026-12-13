import { Stack } from "expo-router";

import { colors } from "@/theme";

// Whichever sign-in screen opens first, Welcome is under it.
export const unstable_settings = { anchor: "welcome" };

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.forest } }}>
      <Stack.Screen name="welcome" />
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="verify" />
      <Stack.Screen name="password" />
      <Stack.Screen name="log-in" />
    </Stack>
  );
}
