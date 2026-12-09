import { launchImageLibraryAsync } from "expo-image-picker";

/** Null when the user changed their mind. */
export async function pickPhoto(): Promise<string | null> {
  const result = await launchImageLibraryAsync({ mediaTypes: "images" });
  return result.canceled ? null : result.assets[0].uri;
}
