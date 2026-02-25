import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetItem,
  ActionsheetItemText,
} from "@/components/ui/actionsheet";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonText } from "@/components/ui/button";
import { Center } from "@/components/ui/center";
import { ArrowRightIcon, CloseIcon, Icon } from "@/components/ui/icon";
import { Link, LinkText } from "@/components/ui/link";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useOnboardUser } from "@/hooks/useOnboardUser";
import { CameraType, CameraView, useCameraPermissions } from "expo-camera";
import * as FileSystem from "expo-file-system";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { Camera, Image as ImageIcon } from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Linking, TouchableOpacity, View } from "react-native";

export default function AvatarScreen() {
  const { t } = useTranslation("onboard");
  const { t: tErrors } = useTranslation("errors");
  const router = useRouter();
  const [isActionSheetOpen, setIsActionSheetOpen] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [cameraType] = useState<CameraType>("back");
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [avatarUri, setAvatarUri] = useState<string | undefined>(undefined);
  const { onboardUser, setOnboardUser } = useOnboardUser();

  // Load avatar URI from stored user data
  useEffect(() => {
    if (onboardUser.avatar?.uri) {
      setAvatarUri(onboardUser.avatar.uri);
    }
  }, [onboardUser.avatar?.uri]);

  const uploadAvatar = async () => {
    setIsActionSheetOpen(true);
  };

  const takePicture = async () => {
    if (!permission || !permission.granted) {
      const { granted } = await requestPermission();
      if (!granted) {
        Alert.alert(
          tErrors("camera.permissionDenied"),
          tErrors("camera.cameraAccess"),
        );
        setIsActionSheetOpen(false);
        return;
      }
    }
    setIsActionSheetOpen(false);
    setShowCamera(true);
  };

  const capturePhoto = async () => {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current?.takePictureAsync({
        base64: true,
        quality: 0.1,
      });
      setAvatarUri(photo?.uri);

      const fileInfo = await FileSystem.getInfoAsync(photo?.uri || "", {
        size: true,
      });
      const fileExtension = photo?.uri?.split(".").pop()?.toLowerCase();
      const fileType =
        fileExtension === "jpg" || fileExtension === "jpeg"
          ? "image/jpeg"
          : "image/png";

      const file = {
        uri: photo?.uri || "",
        name: "avatar.jpg",
        size: fileInfo.exists ? fileInfo.size : 0,
        type: fileType,
      };
      setOnboardUser({ avatar: file as any });
      setShowCamera(false);
    } catch (error) {
      Alert.alert(tErrors("camera.captureFailed"), (error as Error).message);
      setShowCamera(false);
    }
  };

  const pickImageFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        tErrors("camera.permissionDenied"),
        tErrors("camera.photosAccess"),
      );
      setIsActionSheetOpen(false);
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 1,
        allowsMultipleSelection: false,
      });

      if (result.canceled) {
        Alert.alert(
          tErrors("camera.noImageSelected"),
          tErrors("camera.imageNotSelected"),
        );
        setIsActionSheetOpen(false);
        return;
      }
      setAvatarUri(result.assets[0].uri);
      setOnboardUser({ avatar: result.assets[0] });
      setIsActionSheetOpen(false);
    } catch (error) {
      Alert.alert(tErrors("camera.selectionFailed"), (error as Error).message);
      setIsActionSheetOpen(false);
    }
  };

  if (showCamera) {
    return (
      <CameraView style={{ flex: 1 }} facing={cameraType} ref={cameraRef}>
        <VStack
          className="p-4 gap-y-2"
          style={{ position: "absolute", bottom: 0, width: "100%" }}
        >
          <Button
            className="bg-white h-[40px] rounded-lg"
            size="sm"
            onPress={capturePhoto}
          >
            <ButtonText className="text-primary-700">
              {t("avatar.takePhoto")}
            </ButtonText>
          </Button>
          <Button
            className="bg-white h-[40px] rounded-lg"
            size="sm"
            onPress={() => setShowCamera(false)}
          >
            <ButtonText className="text-primary-700">
              {t("avatar.cancel")}
            </ButtonText>
          </Button>
        </VStack>
      </CameraView>
    );
  }

  // Main screen with ActionSheet
  return (
    <Center className="flex-1 bg-primary-0">
      <VStack className="flex-1 w-4/5 justify-between">
        <VStack />
        <VStack className="gap-y-4">
          <Center className="relative">
            <TouchableOpacity onPress={uploadAvatar}>
              <Avatar className="w-[180px] h-[180px] border border-gray-500 bg-[#DCDBDB]">
                {avatarUri ? (
                  <View
                    style={{
                      width: 180,
                      height: 180,
                      borderRadius: 90,
                      overflow: "hidden",
                    }}
                  >
                    <Image
                      source={{ uri: avatarUri }}
                      style={{ width: "100%", height: "100%" }}
                    />
                  </View>
                ) : (
                  <Icon className="w-[72px] h-[72px]" as={Camera} />
                )}
              </Avatar>
            </TouchableOpacity>
            <Text className="text-white text-center text-2xl font-semibold mt-6">
              {t("avatar.title")}
            </Text>
            <Text className="text-[#BED0EA] text-center max-w-[274px]">
              {t("avatar.subtitle")}
            </Text>
          </Center>
        </VStack>
        <VStack className="mb-20">
          <Center>
            <Button
              className="bg-white h-[40px] rounded-lg flex items-center justify-center"
              size="lg"
              variant="solid"
              action="primary"
              onPress={() => router.push("/onboard/fullName")}
            >
              <ButtonText className="text-primary-700 flex">
                {t("avatar.next")}
              </ButtonText>
              <Icon
                as={ArrowRightIcon}
                className="text-primary-700 w-[18px] h-[18px]"
              />
            </Button>
            <Text className="text-typography-400 text-center text-sm mt-2">
              {t("avatar.dontRecognize")}
            </Text>
            <Link onPress={() => Linking.openURL("https://www.on-site.io/")}>
              <LinkText size="sm" className="text-typography-400 text-center">
                {t("avatar.contactSupport")}
              </LinkText>
            </Link>
          </Center>
        </VStack>
      </VStack>

      <Actionsheet
        isOpen={isActionSheetOpen}
        onClose={() => setIsActionSheetOpen(false)}
      >
        <ActionsheetBackdrop />
        <ActionsheetContent>
          <ActionsheetItem>
            <ActionsheetItemText className="text-typography-700 text-xl font-semibold">
              {t("avatar.uploadProfilePicture")}
            </ActionsheetItemText>
          </ActionsheetItem>
          <ActionsheetItem onPress={takePicture}>
            <Icon as={Camera} />
            <ActionsheetItemText className="text-typography-700">
              {t("avatar.takePhoto")}
            </ActionsheetItemText>
          </ActionsheetItem>
          <ActionsheetItem onPress={pickImageFromGallery}>
            <Icon as={ImageIcon} />
            <ActionsheetItemText className="text-typography-700">
              {t("avatar.chooseFromGallery")}
            </ActionsheetItemText>
          </ActionsheetItem>
          <ActionsheetItem onPress={() => setIsActionSheetOpen(false)}>
            <Icon as={CloseIcon} />
            <ActionsheetItemText className="text-typography-700">
              {t("avatar.cancel")}
            </ActionsheetItemText>
          </ActionsheetItem>
        </ActionsheetContent>
      </Actionsheet>
    </Center>
  );
}
