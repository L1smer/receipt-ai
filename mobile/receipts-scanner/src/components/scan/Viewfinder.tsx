import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { colors } from "@/theme";

export type Frame = { x: number; y: number; width: number; height: number };

/** The area to fit a receipt into, leaving room for Pina below. */
export function frameFor(view: { width: number; height: number }): Frame {
  const width = view.width * 0.78;
  return { x: (view.width - width) / 2, y: 28, width, height: view.height - 28 - 116 };
}

/** The corner brackets, with a line sweeping between them while the receipt is being read. */
export function Viewfinder({ frame, isReading }: { frame: Frame; isReading: boolean }) {
  return (
    <View
      style={[
        styles.frame,
        { left: frame.x, top: frame.y, width: frame.width, height: frame.height },
      ]}
    >
      <View style={[styles.corner, styles.topLeft]} />
      <View style={[styles.corner, styles.topRight]} />
      <View style={[styles.corner, styles.bottomLeft]} />
      <View style={[styles.corner, styles.bottomRight]} />
      {isReading && <ScanLine height={frame.height} />}
    </View>
  );
}

function ScanLine({ height }: { height: number }) {
  const reducedMotion = useReducedMotion();
  const position = useSharedValue(reducedMotion ? 0.4 : 0.06);

  useEffect(() => {
    if (reducedMotion) return;
    position.set(
      withRepeat(
        withTiming(0.94, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(position);
  }, [position, reducedMotion]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: position.get() * height }] }));

  return <Animated.View style={[styles.line, style]} />;
}

const styles = StyleSheet.create({
  frame: { position: "absolute", pointerEvents: "none" },
  corner: { position: "absolute", width: 32, height: 32, borderColor: colors.pineapple },
  topLeft: { left: 0, top: 0, borderLeftWidth: 4, borderTopWidth: 4, borderTopLeftRadius: 12 },
  topRight: { right: 0, top: 0, borderRightWidth: 4, borderTopWidth: 4, borderTopRightRadius: 12 },
  bottomLeft: {
    left: 0,
    bottom: 0,
    borderLeftWidth: 4,
    borderBottomWidth: 4,
    borderBottomLeftRadius: 12,
  },
  bottomRight: {
    right: 0,
    bottom: 0,
    borderRightWidth: 4,
    borderBottomWidth: 4,
    borderBottomRightRadius: 12,
  },
  line: {
    position: "absolute",
    left: -2,
    right: -2,
    top: 0,
    height: 3,
    backgroundColor: colors.pineapple,
    boxShadow: "0 0 18px 4px rgba(242, 179, 58, 0.55)",
  },
});
