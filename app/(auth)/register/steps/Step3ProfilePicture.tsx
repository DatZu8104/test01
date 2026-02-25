import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetItem,
  ActionsheetItemText,
} from "@/components/ui/actionsheet";
import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { CloseIcon, Icon } from "@/components/ui/icon";
import { Image as UIImage } from "@/components/ui/image";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import { Feather, Ionicons } from "@expo/vector-icons";
import { Camera, ImageIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";

interface Step3ProfilePictureProps {
  profilePicture: ImagePicker.ImagePickerAsset | null;
  onProfilePictureChange: (image: ImagePicker.ImagePickerAsset | null) => void;
  onContinue: () => void;
}

const Step3ProfilePicture = ({
  profilePicture,
  onProfilePictureChange,
  onContinue,
}: Step3ProfilePictureProps) => {
  const { t } = useTranslation("auth");
  const insets = useSafeAreaInsets();
  const [isActionSheetOpen, setIsActionSheetOpen] = useState(false);

  const pickImageFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        t("register.step3.permissionDenied"),
        t("register.step3.permissionMessage"),
      );
      setIsActionSheetOpen(false);
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled) {
        setIsActionSheetOpen(false);
        return;
      }
      onProfilePictureChange(result.assets[0]);
      setIsActionSheetOpen(false);
    } catch (error) {
      Alert.alert(t("register.step3.error"), (error as Error).message);
      setIsActionSheetOpen(false);
    }
  };

  const takePicture = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          t("register.step3.permissionDenied"),
          t("register.step3.cameraPermissionMessage"),
        );
        setIsActionSheetOpen(false);
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        onProfilePictureChange(result.assets[0]);
      }
      setIsActionSheetOpen(false);
    } catch (error) {
      Alert.alert(t("register.step3.error"), (error as Error).message);
      setIsActionSheetOpen(false);
    }
  };

  return (
    <View style={styles.container}>
      <Center className="flex-1">
        <VStack className="flex-1 justify-between w-full">
          <VStack className="gap-y-4">
            <Center className="relative mt-20">
              <HStack className="items-center gap-3 mb-12">
                <UIImage
                  source={require("@/assets/images/camera-icon.png")}
                  resizeMode="cover"
                  className="w-[28px] aspect-square"
                  alt="camera-icon"
                />
                <Heading size="2xl" className="text-[#1B3E72]">
                  {t("register.step3.title")}
                </Heading>
              </HStack>
              <Box className="mt-4">
                <TouchableOpacity
                  onPress={() => setIsActionSheetOpen(true)}
                  style={styles.imageContainer}
                  activeOpacity={0.8}
                >
                  {profilePicture ? (
                    <Image
                      source={{ uri: profilePicture.uri }}
                      style={styles.profileImage}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={styles.uploadIconContainer}>
                      <Feather name="upload" size={60} color="#1B3E72" />
                    </View>
                  )}
                </TouchableOpacity>
              </Box>
              <Text className="text-center text-base color-[#1B3E72] mt-7">
                {t("register.step3.subtitle")}
              </Text>
            </Center>
          </VStack>
          <VStack className="mb-20">
            <TouchableOpacity
              onPress={onContinue}
              style={styles.continueButton}
              activeOpacity={0.5}
            >
              <Text className="text-center text-base color-white font-medium">
                {t("register.continue")}
              </Text>
            </TouchableOpacity>
          </VStack>
        </VStack>
      </Center>
      <Actionsheet
        isOpen={isActionSheetOpen}
        onClose={() => setIsActionSheetOpen(false)}
      >
        <ActionsheetBackdrop />
        <ActionsheetContent
          style={{
            paddingBottom:
              Platform.OS === "android" ? insets.bottom : undefined,
          }}
        >
          <ActionsheetItem>
            <ActionsheetItemText className="text-typography-700 text-xl font-semibold">
              {t("register.step3.title")}
            </ActionsheetItemText>
          </ActionsheetItem>
          <ActionsheetItem onPress={takePicture}>
            <Icon as={Camera} />
            <ActionsheetItemText className="text-typography-700">
              {t("register.step3.takePhoto")}
            </ActionsheetItemText>
          </ActionsheetItem>
          <ActionsheetItem onPress={pickImageFromGallery}>
            <Icon as={ImageIcon} />
            <ActionsheetItemText className="text-typography-700">
              {t("register.step3.chooseFromLibrary")}
            </ActionsheetItemText>
          </ActionsheetItem>
          <ActionsheetItem onPress={() => setIsActionSheetOpen(false)}>
            <Icon as={CloseIcon} />
            <ActionsheetItemText className="text-typography-700">
              {t("register.step3.cancel")}
            </ActionsheetItemText>
          </ActionsheetItem>
        </ActionsheetContent>
      </Actionsheet>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 36,
    paddingTop: 60,
  },
  imageContainer: {
    width: 210,
    height: 210,
    borderRadius: 9999,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: tailwindColors.light.blue,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  profileImage: {
    width: "100%",
    height: "100%",
  },
  uploadIconContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  continueButton: {
    backgroundColor: "#1B3E72",
    borderRadius: 25,
    paddingVertical: 16,
    width: "100%",
  },
});

export default Step3ProfilePicture;
