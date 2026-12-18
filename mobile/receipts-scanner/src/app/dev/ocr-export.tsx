import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { colors, fonts } from "@/theme";
import { EXPORT_FILE } from "@/hooks/ocrExport";
import { useOcrExport, type Step } from "@/hooks/useOcrExport";

/** Developer tool, opened from the dev menu: OCR text of a folder of photos for model training. */
export default function OcrExportScreen() {
  const insets = useSafeAreaInsets();
  const { state, chooseFolder, start, stop, retrySkipped } = useOcrExport();
  const now = useClock(state.phase === "reading");

  if (!__DEV__) return <Redirect href="/" />;

  const reading = state.phase === "reading";

  return (
    <ScrollView
      style={{ marginTop: insets.top }}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 20 }]}
    >
      <Text style={styles.title}>OCR export</Text>
      <Text style={styles.text}>
        Choose a folder of receipt photos. Each photo is read like a photo from the gallery, and the
        text goes into {EXPORT_FILE} in the same folder. Photos already in that file are skipped, so
        you can stop and continue later. Keep the screen on while it reads.
      </Text>

      <View style={styles.card}>
        <Text style={styles.status}>{describe(state)}</Text>
        {state.phase === "reading" && (
          <Text style={styles.text}>
            {STEPS[state.step]}, {seconds(now - state.stepStartedAt)}
          </Text>
        )}
        {(state.phase === "reading" || state.phase === "finished") && state.skipped.length > 0 && (
          <Text style={styles.warning}>
            Skipped, froze an earlier run: {state.skipped.join(", ")}
          </Text>
        )}
        {state.phase === "finished" && state.failed.length > 0 && (
          <Text style={styles.warning}>
            Could not read: {state.failed.join(", ")}
            {state.firstError ? `\n\nFirst error: ${state.firstError}` : ""}
          </Text>
        )}
      </View>

      {reading ? (
        <Button label="Stop after this photo" variant="outline" onPress={stop} />
      ) : (
        <>
          <Button
            label="Start reading"
            onPress={start}
            disabled={state.phase !== "ready" || state.toRead === 0}
          />
          {state.phase === "ready" && state.skipped > 0 && (
            <Button
              label={`Try the ${state.skipped} skipped photos again`}
              variant="outline"
              onPress={retrySkipped}
            />
          )}
          <Button label="Choose folder" variant="outline" onPress={chooseFolder} />
          <Button label="Close" variant="ghost" onPress={() => router.back()} />
        </>
      )}
    </ScrollView>
  );
}

const STEPS: Record<Step, string> = {
  preparing: "Turning the photo upright",
  latin: "Reading Latin text",
  cyrillic: "Reading Cyrillic text",
  parsing: "Parsing",
};

const seconds = (ms: number) => `${Math.max(0, Math.round(ms / 1000))} s`;

/** The time, updated every second while `running`, for the step timer. */
function useClock(running: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return now;
}

function describe(state: ReturnType<typeof useOcrExport>["state"]): string {
  switch (state.phase) {
    case "idle":
      return "No folder chosen.";
    case "ready":
      return (
        `${state.folder}: ${state.done} photos already read, ${state.toRead} to read` +
        (state.skipped > 0 ? `, ${state.skipped} skipped because they froze a run.` : ".")
      );
    case "reading":
      return `${state.folder}: reading ${state.current} (${state.done + 1} of ${state.total}).`;
    case "finished":
      return `${state.folder}: ${state.stopped ? "stopped" : "done"}. ${state.done} photos in ${EXPORT_FILE}.`;
    case "failed":
      return `Something went wrong: ${state.message}`;
  }
}

const styles = StyleSheet.create({
  content: { gap: 16, padding: 24 },
  title: { fontFamily: fonts.displayHeavy, fontSize: 24, color: colors.cream },
  text: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.textSoft },
  card: { gap: 8, padding: 16, borderRadius: 20, backgroundColor: colors.moss },
  status: { fontFamily: fonts.semibold, fontSize: 15, color: colors.cream },
  warning: { fontFamily: fonts.regular, fontSize: 13, color: colors.blushSoft },
});
