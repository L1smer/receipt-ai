import { Image } from "expo-image";
import { Modal, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "@/components/IconButton";
import { colors } from "@/theme";

export function PhotoModal({ uri, onClose }: { uri: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal statusBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={styles.screen}>
        <Image
          source={uri}
          style={styles.photo}
          contentFit="contain"
          accessibilityLabel="Photo of the receipt"
        />
        <View style={[styles.close, { top: insets.top + 12 }]}>
          <IconButton icon="close" label="Close the photo" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.forestDeep },
  photo: { flex: 1 },
  close: { position: "absolute", left: 16 },
});
