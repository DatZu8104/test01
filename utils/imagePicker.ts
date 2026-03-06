import * as ImagePicker from "expo-image-picker";
import { Alert } from "react-native";

export const requestCameraPermission = async (): Promise<boolean> => {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== "granted") {
    Alert.alert(
      "Permission denied",
      "Sorry, we need camera permissions to take photos!",
    );
    return false;
  }
  return true;
};

export const requestMediaLibraryPermission = async (): Promise<boolean> => {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== "granted") {
    Alert.alert(
      "Permission denied",
      "Sorry, we need media library permissions to select photos!",
    );
    return false;
  }
  return true;
};
