import { CameraView, useCameraPermissions } from "expo-camera";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/IconButton";
import { Pina } from "@/components/pina/Pina";
import { PinaBubble } from "@/components/pina/PinaBubble";
import { frameFor, Viewfinder } from "@/components/scan/Viewfinder";
import { colors, fonts } from "@/theme";
import { useScanViewModel } from "@/viewmodels/useScanViewModel";

const openReview = (id: string) => router.replace({ pathname: "/receipt/[id]", params: { id } });

export default function ScanScreen() {
  const insets = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [isCameraReady, setCameraReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [preview, setPreview] = useState({ width: 0, height: 0 });
  const scan = useScanViewModel(openReview);

  const { state, message } = scan;
  const isIdle = state.phase === "ready";
  const hasCamera = permission?.granted ?? false;
  const canCapture = isIdle && hasCamera && isCameraReady;
  const needsHelp = state.phase === "failed" || (isIdle && scan.isModelMissing);
  const frame = frameFor(preview);

  async function capture() {
    const photo = await camera.current?.takePictureAsync({ shutterSound: false });
    if (photo) await scan.read({ uri: photo.uri, source: "camera", framing: { preview, frame } });
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <IconButton icon="close" label="Close scanner" onPress={() => router.back()} />
        <View style={styles.pill}>
          <Icon name="lock" size={14} color={colors.mint} />
          <Text style={styles.pillText}>Offline · on this phone</Text>
        </View>
        <IconButton
          icon="flash"
          label={torch ? "Turn the light off" : "Turn the light on"}
          color={torch ? colors.pineapple : colors.cream}
          disabled={!hasCamera}
          onPress={() => setTorch(!torch)}
        />
      </View>

      <View
        style={styles.preview}
        onLayout={({ nativeEvent: { layout } }) =>
          setPreview({ width: layout.width, height: layout.height })
        }
      >
        {hasCamera && (
          <CameraView
            ref={camera}
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch && isIdle}
            onCameraReady={() => setCameraReady(true)}
          />
        )}
        {!isIdle && (
          <Image
            source={state.photo.uri}
            style={[StyleSheet.absoluteFill, styles.photo]}
            // A camera photo stays where the preview was. One from the gallery is shown whole.
            contentFit={state.photo.source === "camera" ? "cover" : "contain"}
          />
        )}

        {(hasCamera || !isIdle) && preview.height > 0 && (
          <Viewfinder frame={frame} isReading={state.phase === "reading"} />
        )}

        {isIdle && permission && !hasCamera && (
          <View style={styles.center}>
            <Pina mood="happy" size={110} />
            <Text style={styles.centerText}>
              I need the camera to see your receipts. Photos stay on this phone.
            </Text>
            <Button
              label={permission.canAskAgain ? "Allow the camera" : "Open settings"}
              style={styles.centerButton}
              onPress={permission.canAskAgain ? requestPermission : () => Linking.openSettings()}
            />
          </View>
        )}

        {isIdle && hasCamera && !message && (
          <View style={styles.hint}>
            <Text style={styles.hintText}>Fit the whole receipt inside the corners</Text>
          </View>
        )}

        {message && (hasCamera || !isIdle) && (
          <View style={styles.pina}>
            <Pina mood={message.mood} size={104} glow={message.mood === "focused"} />
            <PinaBubble text={message.text} style={styles.bubble} />
          </View>
        )}
      </View>

      <View style={[styles.controls, { marginBottom: insets.bottom + 22 }]}>
        {needsHelp ? (
          <>
            <Button
              label="Type it in"
              variant="outline"
              style={styles.grow}
              onPress={scan.typeItIn}
            />
            <Button
              label="Try again"
              style={styles.grow}
              onPress={state.phase === "failed" ? scan.tryAgain : scan.retryModel}
            />
          </>
        ) : (
          <>
            <IconButton
              icon="image"
              label="Import from gallery"
              shape="square"
              disabled={!isIdle}
              onPress={scan.readFromGallery}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Capture receipt"
              accessibilityState={{ disabled: !canCapture }}
              disabled={!canCapture}
              onPress={capture}
              style={({ pressed }) => [styles.shutter, (pressed || !canCapture) && styles.dimmed]}
            >
              <View style={styles.shutterInner} />
            </Pressable>
            <View style={styles.spacer} />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.forestDeep },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: colors.moss,
  },
  pillText: { fontFamily: fonts.extrabold, fontSize: 12, color: colors.mint },
  preview: {
    flex: 1,
    marginTop: 8,
    marginHorizontal: 16,
    borderRadius: 32,
    overflow: "hidden",
    backgroundColor: colors.camera,
  },
  photo: { backgroundColor: colors.camera },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 24,
  },
  centerText: {
    fontFamily: fonts.bold,
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
    color: colors.cream,
  },
  centerButton: { alignSelf: "stretch" },
  hint: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 36,
    alignItems: "center",
    pointerEvents: "none",
  },
  hintText: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 17,
    overflow: "hidden",
    backgroundColor: colors.forestDeep,
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.cream,
  },
  // Pina peeks in from below the edge.
  pina: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: -34,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
    pointerEvents: "none",
  },
  bubble: { flexShrink: 1, marginBottom: 70 },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    height: 78, // the same for every state, so the preview never jumps
    marginTop: 22,
    paddingHorizontal: 40,
  },
  grow: { flex: 1 },
  shutter: {
    width: 78,
    height: 78,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderRadius: 39,
    borderColor: colors.pineapple,
  },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.pineapple },
  dimmed: { opacity: 0.5 },
  spacer: { width: 52 },
});
