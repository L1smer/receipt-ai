import { forwardRef, useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, type TextInput } from "react-native";

import { colors } from "@/theme";

import { Icon } from "./Icon";
import { TextField } from "./TextField";

type Props = Omit<ComponentProps<typeof TextField>, "secureTextEntry" | "accessory">;

/** Hides what is typed until the eye is pressed. */
export const PasswordField = forwardRef<TextInput, Props>(function PasswordField(props, ref) {
  const [isShown, setShown] = useState(false);

  return (
    <TextField
      ref={ref}
      secureTextEntry={!isShown}
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
      accessory={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isShown ? "Hide password" : "Show password"}
          onPress={() => setShown(!isShown)}
          style={({ pressed }) => [styles.eye, pressed && styles.pressed]}
        >
          <Icon name={isShown ? "eyeOff" : "eye"} color={colors.textSoft} strokeWidth={1.8} />
        </Pressable>
      }
      {...props}
    />
  );
});

const styles = StyleSheet.create({
  eye: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.6 },
});
