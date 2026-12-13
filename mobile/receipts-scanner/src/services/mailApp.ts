import * as IntentLauncher from "expo-intent-launcher";
import { Linking, Platform } from "react-native";

const FLAG_ACTIVITY_NEW_TASK = 0x10000000;

/** Opens the phone's email app at its inbox. Resolves to false when there is none. */
export async function openMailApp(): Promise<boolean> {
  try {
    if (Platform.OS === "android") {
      // In its own task, so the promise does not wait until the mail app closes.
      await IntentLauncher.startActivityAsync("android.intent.action.MAIN", {
        category: "android.intent.category.APP_EMAIL",
        flags: FLAG_ACTIVITY_NEW_TASK,
      });
    } else {
      await Linking.openURL("message:");
    }
    return true;
  } catch {
    return false;
  }
}
