import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { KeyboardSafeView } from "@/components/KeyboardSafeView";
import { colors } from "@/theme";

type Props = {
  header?: ReactNode;
  children: ReactNode;
  /** The actions, kept at the bottom and above the keyboard. */
  footer: ReactNode;
};

/** The frame of the sign-in screens, and of deleting the account. */
export function AuthScreen({ header, children, footer }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardSafeView style={[styles.screen, { paddingTop: insets.top }]}>
      {header}
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>{footer}</View>
    </KeyboardSafeView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.forest },
  content: { flexGrow: 1, gap: 22, paddingTop: 4, paddingHorizontal: 20, paddingBottom: 16 },
  footer: { gap: 12, paddingTop: 12, paddingHorizontal: 20 },
});
