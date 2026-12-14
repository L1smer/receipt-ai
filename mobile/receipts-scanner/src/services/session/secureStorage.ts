import * as SecureStore from "expo-secure-store";

import type { SecretStorage } from "./session";

/** The Android Keystore and the iOS Keychain. */
export const secureStorage: SecretStorage = {
  get: (key) => SecureStore.getItemAsync(key),
  set: (key, value) => SecureStore.setItemAsync(key, value),
  remove: (key) => SecureStore.deleteItemAsync(key),
};
