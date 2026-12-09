import { Tabs } from "expo-router";

import { TabBar } from "@/components/TabBar";
import { colors } from "@/theme";

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={() => <TabBar />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.forest } }}
    />
  );
}
