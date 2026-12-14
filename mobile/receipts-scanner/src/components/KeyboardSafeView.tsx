import { useEffect, useState } from "react";
import { Dimensions, Keyboard, Platform, View, type ViewProps } from "react-native";

/**
 * Keeps its content above the keyboard. React Native's KeyboardAvoidingView leaves a gap behind when
 * the keyboard closes on Android, because it takes the system bars for a keyboard.
 */
export function KeyboardSafeView({ style, ...props }: ViewProps) {
  return <View style={[style, { paddingBottom: useKeyboardHeight() }]} {...props} />;
}

function useKeyboardHeight(): number {
  // A screen can open with the keyboard already up, focus moving from the screen before.
  const [height, setHeight] = useState(() => {
    const metrics = Keyboard.metrics();
    return metrics ? Math.max(0, Dimensions.get("screen").height - metrics.screenY) : 0;
  });

  useEffect(() => {
    // Only iOS announces the keyboard before it moves.
    const isIos = Platform.OS === "ios";
    const shown = Keyboard.addListener(
      isIos ? "keyboardWillShow" : "keyboardDidShow",
      ({ endCoordinates }) =>
        setHeight(Math.max(0, Dimensions.get("screen").height - endCoordinates.screenY)),
    );
    const hidden = Keyboard.addListener(isIos ? "keyboardWillHide" : "keyboardDidHide", () =>
      setHeight(0),
    );
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  return height;
}
