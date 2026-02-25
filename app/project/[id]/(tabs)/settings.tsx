import Logger from "@/api/Logger";
import { deleteAccount as deleteAccountApi, updateUser } from "@/api/user";
import Container from "@/components/Container";
import CustomAvatar from "@/components/CustomAvatar";
import InputCustom from "@/components/Input";
import LoadingIndicator from "@/components/LoadingIndicator";
import RoundedTransparentButton from "@/components/RoundedTransparentButton";
import SafeAreaViewWrapper from "@/components/SafeAreaViewWrapper";
import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetItem,
  ActionsheetItemText,
} from "@/components/ui/actionsheet";
import { Box } from "@/components/ui/box";
import { Button, ButtonText } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { CloseIcon, Icon, SearchIcon } from "@/components/ui/icon";
import { Input, InputField, InputSlot } from "@/components/ui/input";
import { Link, LinkText } from "@/components/ui/link";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import {
  LanguageCode,
  Languages as LanguagesList,
  normalizeLanguageFields,
} from "@/constants/Languages";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { authState } from "@/recoil/authAtom";
import { languageState } from "@/recoil/languageAtom";
import { projectState } from "@/recoil/projectState";
import { taskState } from "@/recoil/taskState";
import { performLogout } from "@/utils/logout";
import { isInternal, Roles } from "@/utils/roles";
import { AntDesign, Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import {
  FileType,
  useConnection,
  useSendbirdChat,
} from "@sendbird/uikit-react-native";
import { useQueryClient } from "@tanstack/react-query";
import classNames from "classnames";
import { CameraType, CameraView, useCameraPermissions } from "expo-camera";
import Constants from "expo-constants";
import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { useNavigation, useRouter } from "expo-router";
import {
  Camera,
  CheckIcon,
  ChevronRightIcon,
  Flag,
  GlobeIcon,
  ImageIcon,
  Languages,
  Mic,
} from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Linking,
  Modal,
  Platform,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
} from "react-native";
import { useAuth0 } from "react-native-auth0";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useRecoilState, useResetRecoilState } from "recoil";

const SettingsScreen = () => {
  const { t } = useTranslation("project");
  const { t: tErrors } = useTranslation("errors");
  const { t: tSettings } = useTranslation("settings");
  const { width, height } = useWindowDimensions();
  const { disconnect } = useConnection();
  const resetAuth = useResetRecoilState(authState);
  const resetProject = useResetRecoilState(projectState);
  const resetTask = useResetRecoilState(taskState);
  const { sdk } = useSendbirdChat();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { clearCredentials, clearSession, user } = useAuth0();
  const { currentUser, updateCurrentUserInfo } = useSendbirdChat();
  const [isActionSheetOpen, setIsActionSheetOpen] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [showPermisstion, setShowPermisstion] = useState(false);
  const [facing, setFacing] = useState<CameraType>("back");
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [avatarUri, setAvatarUri] = useState<string | undefined>(undefined);
  const [displayName, setDisplayName] = useState<string | undefined>(
    currentUser?.nickname,
  );
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [showLanguageBottomSheet, setShowLanguageBottomSheet] = useState(false);
  const [preferenceTarget, setPreferenceTarget] = useState<
    "first" | "second" | "inApp" | null
  >(null);
  const [file, setFile] = useState<FileType | null>(null);
  // Check if a language is selected for the current preference target
  const isLanguageSelected = (language: {
    name: string;
    code: string;
  }): boolean => {
    if (preferenceTarget === "first") {
      return selectedLanguage.messageLanguage === language.code;
    } else if (preferenceTarget === "second") {
      return selectedLanguage.secondLanguage === language.code;
    } else if (preferenceTarget === "inApp") {
      return selectedLanguage.inAppLanguage === language.code;
    }
    return false;
  };

  const getLanguageDisplayText = (
    languageCode: LanguageCode | null,
  ): string => {
    if (!languageCode) {
      return "--";
    }

    const language = LanguagesList.find((lang) => lang.code === languageCode);

    return language ? `${language.name} (${language.code})` : "--";
  };

  const [selectedLanguage, setSelectedLanguage] = useRecoilState(languageState);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isFlashOn, setIsFlashOn] = useState<boolean>(false);
  const { data: userInfo, isLoading: isLoadingUser } = useGetCurrentUser();

  useEffect(() => {
    if (!userInfo?.configurations) {
      return;
    }

    // Only update if configurations has actual values
    // Merge with existing state instead of replacing to avoid overwriting MMKV values with undefined
    const configs = userInfo.configurations;
    const hasValidValues =
      configs.voiceLanguage !== undefined ||
      configs.messageLanguage !== undefined ||
      configs.secondLanguage !== undefined ||
      configs.inAppLanguage !== undefined;

    if (hasValidValues) {
      setSelectedLanguage((prev) => ({
        ...prev,
        ...normalizeLanguageFields(configs),
      }));
    }
  }, [userInfo, setSelectedLanguage]);

  useFocusEffect(
    useCallback(() => {
      setShowPermisstion(false);
      setIsActionSheetOpen(false);
      // Refresh user data when screen is focused to get latest avatar
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    }, [queryClient]),
  );

  const uploadAvatar = async () => {
    setIsActionSheetOpen(true);
  };

  const [searchLanguage, setSearchLanguage] = useState<string | null>(null);

  const takePicture = async () => {
    // Check if permission is denied
    if (permission?.status === "denied") {
      Alert.alert(
        tErrors("camera.permissionDenied"),
        tErrors("camera.cameraAccess"),
      );
      setIsActionSheetOpen(false);
      return;
    }

    if (!permission || !permission.granted) {
      setShowPermisstion(true);
      return;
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
      } as unknown as FileType;
      setFile(file);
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
      const updateFile = {
        uri: result.assets[0].uri,
        name: result.assets[0].fileName,
        size: result.assets[0].fileSize,
        type: result.assets[0].mimeType,
      } as FileType;
      setFile(updateFile);
      setIsActionSheetOpen(false);
    } catch (error) {
      Alert.alert(tErrors("camera.selectionFailed"), (error as Error).message);
      setIsActionSheetOpen(false);
    }
  };

  const openSystemNotificationSettings = async () => {
    try {
      if (Platform.OS === "ios") {
        await Linking.openURL("app-settings:");
      } else if (Platform.OS === "android") {
        await Linking.sendIntent("android.settings.APP_NOTIFICATION_SETTINGS", [
          {
            key: "android.provider.extra.APP_PACKAGE",
            value: "com.onsitemain.onsite",
          },
        ]);
      }
    } catch (error) {
      Alert.alert(
        tErrors("general.error"),
        tErrors("settings.cantOpenNotificationSettings"),
      );
      console.error(error);
    }
  };

  const deleteAccount = async () => {
    Alert.alert(t("settings.deleteAccount"), t("settings.confirmDelete"), [
      {
        text: t("settings.actions.cancel"),
        style: "cancel",
      },
      {
        text: t("settings.actions.delete"),
        onPress: async () => {
          try {
            setIsLoading(true);
            const response = await deleteAccountApi();
            if (response.status === 200) {
              Alert.alert(
                tErrors("general.success"),
                tErrors("account.deleteSuccess"),
              );
              await logout();
            } else if (response.status === 400) {
              Alert.alert(
                tErrors("general.error"),
                tErrors("account.notExist"),
              );
            } else {
              Alert.alert(
                tErrors("general.error"),
                tErrors("account.deleteError"),
              );
            }
          } catch (error) {
            Alert.alert(
              tErrors("general.error"),
              tErrors("account.deleteError"),
            );
            console.error(error);
          } finally {
            setIsLoading(false);
          }
        },
      },
    ]);
  };
  const toggleCameraFacing = () => {
    setFacing((current) => (current === "back" ? "front" : "back"));
  };
  const logout = async () => {
    try {
      setIsLoading(true);
      await performLogout({
        sendbirdSDK: sdk,
        queryClient,
        auth0: { clearCredentials, clearSession, user },
        resetAuth,
        resetProject,
        resetTask,
        disconnect,
      });
      router.dismissTo("/(auth)/welcome");
    } catch (error) {
      Logger.error("logout error", error);
    } finally {
      setIsLoading(false);
    }
  };
  if (showPermisstion) {
    if (!permission) {
      // Camera permissions are still loading.
      return <Box className="bg-background-white" />;
    }

    if (!permission.granted) {
      return (
        <Box className="flex-1 justify-center items-center px-4">
          <Text size="lg" className="text-center">
            {tErrors("camera.cameraAccess")}
          </Text>
          <HStack className="gap-4 mt-4">
            {permission.canAskAgain ? (
              <Button className="bg-primary-0" onPress={requestPermission}>
                <ButtonText className="color-typography-white">
                  {t("settings.permissions.continue")}
                </ButtonText>
              </Button>
            ) : (
              <Button
                className="bg-primary-0"
                onPress={() => Linking.openSettings()}
              >
                <ButtonText className="color-typography-white">
                  {t("settings.permissions.openSettings")}
                </ButtonText>
              </Button>
            )}
          </HStack>
        </Box>
      );
    }
  }

  if (showCamera) {
    return (
      <Modal
        visible={true}
        animationType="slide"
        presentationStyle="fullScreen"
        statusBarTranslucent={true}
      >
        <CameraView
          style={{ flex: 1 }}
          facing={facing}
          ref={cameraRef}
          flash={isFlashOn ? "on" : "off"}
        >
          <SafeAreaViewWrapper useInsets className="flex-1 flex-col">
            <Box className="flex-1 flex flex-col justify-between items-center">
              <Container className="w-full flex flex-row justify-between items-center">
                <RoundedTransparentButton
                  icon={<AntDesign name="left" size={20} color="#FFFFFF" />}
                  onPress={() => setShowCamera(false)}
                />

                <HStack className="gap-2">
                  <RoundedTransparentButton
                    icon={
                      <Ionicons
                        name={isFlashOn ? "flash" : "flash-off"}
                        size={20}
                        color="#FFFFFF"
                      />
                    }
                    className={classNames({
                      "bg-warning-500": isFlashOn,
                    })}
                    onPress={() => setIsFlashOn(!isFlashOn)}
                  />
                  <RoundedTransparentButton
                    icon={<Ionicons name="reload" size={20} color="#FFFFFF" />}
                    onPress={toggleCameraFacing}
                  />
                </HStack>
              </Container>
              <TouchableOpacity
                onPress={capturePhoto}
                className="p-[2] rounded-full border-4 border-white opacity-85 flex justify-center items-center"
              >
                <Box className="p-8 rounded-full bg-background-white" />
              </TouchableOpacity>
            </Box>
          </SafeAreaViewWrapper>
        </CameraView>
      </Modal>
    );
  }

  const handleSave = async () => {
    setIsLoading(true);
    try {
      if (file) {
        const user = await updateCurrentUserInfo(displayName, file);
        await updateUser({
          display_name: displayName,
          profile_url: user.profileUrl,
          configurations: {
            ...selectedLanguage,
          },
        });
      } else {
        await updateUser({
          display_name: displayName,
          profile_url: currentUser?.profileUrl,
          configurations: {
            ...selectedLanguage,
          },
        });
      }
      Alert.alert(tErrors("general.success"), tErrors("account.updateSuccess"));
    } catch (error) {
      Alert.alert(tErrors("general.error"), (error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <SafeAreaView className="flex-1">
        <VStack className="w-full bg-[#F2F1F1] m-6 mt-8">
          <Heading size="2xl" className="text-black">
            {t("settings.title")}
          </Heading>
        </VStack>
        <VStack className="gap-y-4 bg-[#F6F6F6] w-full h-full flex items-center px-6 border-t border-solid border-t-[#D3D3D3]">
          <TouchableOpacity onPress={uploadAvatar}>
            <VStack className="items-center mt-8 mb-4">
              <CustomAvatar
                profileUrl={
                  avatarUri ||
                  currentUser?.profileUrl ||
                  userInfo?.profile_url ||
                  ""
                }
                userName={currentUser?.nickname || userInfo?.display_name || ""}
                size="lg"
                className="w-[150px] h-[150px] border border-gray-300 mb-4"
              />

              <Text className="text-typography-900 font-geistMedium text-base">
                {t("settings.profile.editProfilePicture")}
              </Text>
            </VStack>
          </TouchableOpacity>
          <VStack className="gap-y-2 flex">
            <Text className="text-typography-900 font-geistMedium">
              {t("settings.profile.fullName")}
            </Text>
            <Input
              className="border-[#D3D3D3] rounded-lg data-[focus=true]:border-[#D3D3D3] border border-solid w-full"
              size="xl"
              isReadOnly
            >
              <InputField
                placeholder={t("settings.profile.fullName")}
                className="text-typography-900 text-base font-geist bg-[#F2F1F1]"
                value={
                  currentUser?.userId.includes("sms|")
                    ? currentUser?.nickname
                    : currentUser?.userId
                }
              />
            </Input>
          </VStack>
          <VStack className="gap-y-2">
            <Text className="text-typography-900 font-geistMedium">
              {t("settings.profile.displayName")}
            </Text>
            <Input
              className="border-[#D3D3D3] rounded-lg data-[focus=true]:border-[#D3D3D3] border border-solid w-full"
              size="xl"
            >
              <InputField
                placeholder={t("settings.profile.displayName")}
                className="text-black text-md bg-[#FFF]"
                value={displayName}
                onChangeText={(text: string) => setDisplayName(text)}
              />
            </Input>
          </VStack>
          <VStack className="gap-y-2 w-full">
            <Text className="text-typography-900 font-geistMedium">
              {t("settings.language.title")}
            </Text>
            <TouchableOpacity
              onPress={() => {
                setPreferenceTarget("inApp");
                setShowLanguageBottomSheet(true);
              }}
            >
              <Box className="flex flex-column justify-between w-full border-[#D3D3D3] border border-solid rounded-lg bg-[#FFF] px-3 py-2.5 ">
                <Box className="flex flex-row items-center justify-between w-full">
                  <Box className="flex flex-row items-center gap-x-2">
                    <Icon as={Languages} className="text-typography-900" />
                    <Text className="text-typography-900 font-geist">
                      {tSettings("language.appLanguage")}
                    </Text>
                  </Box>
                  <HStack className="items-center gap-x-1">
                    <Text
                      className="text-typography-600 max-w-[150px] font-geist"
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {getLanguageDisplayText(selectedLanguage.inAppLanguage)}
                    </Text>
                    <Icon
                      as={ChevronRightIcon}
                      className="text-typography-600"
                    />
                  </HStack>
                </Box>
              </Box>
            </TouchableOpacity>
            <Box className="flex flex-column justify-between w-full border-[#D3D3D3] border border-solid rounded-lg bg-[#FFF] px-3 py-2.5 mt-1">
              <Box className="flex flex-row items-center justify-between w-full pb-2">
                <Box className="flex flex-row items-center gap-x-2">
                  <Icon as={Mic} />
                  <Text className="text-typography-900 font-geist">
                    {t("settings.language.voiceTranscription")}
                  </Text>
                </Box>
                <Switch
                  value={selectedLanguage.voiceLanguage}
                  onValueChange={(value) =>
                    setSelectedLanguage({
                      ...selectedLanguage,
                      voiceLanguage: value,
                    })
                  }
                  trackColor={{ false: "#E5E5E5", true: "#0DA6F2" }}
                  thumbColor="#FBFBFB"
                  ios_backgroundColor="#E5E5E5"
                />
              </Box>
              <Box className="flex flex-row items-center justify-between w-full border-t border-gray-200 pt-2">
                <Box className="flex flex-row items-center gap-x-2">
                  <Icon as={GlobeIcon} />
                  <Text className="text-typography-900 font-geist">
                    {t("settings.language.messageTranslation")}
                  </Text>
                </Box>
                <Switch
                  value={!!selectedLanguage.messageLanguage}
                  onValueChange={(value) =>
                    setSelectedLanguage({
                      ...selectedLanguage,
                      messageLanguage: value ? "en" : null,
                      secondLanguage: value ? "zh-CN" : null,
                    })
                  }
                  trackColor={{ false: "#E5E5E5", true: "#0DA6F2" }}
                  thumbColor="#FBFBFB"
                  ios_backgroundColor="#E5E5E5"
                />
              </Box>
              {selectedLanguage.messageLanguage && (
                <>
                  <TouchableOpacity
                    onPress={() => {
                      setPreferenceTarget("first");
                      setShowLanguageBottomSheet(true);
                    }}
                  >
                    <Box className="flex flex-row items-center justify-between border-t border-gray-200 pt-3 pb-2 mt-2">
                      <Text className="text-typography-900 font-geist flex-shrink">
                        {t("settings.language.firstPreference")}
                      </Text>
                      <HStack className="items-center gap-x-1 flex-shrink-0">
                        <Text
                          className="text-typography-600 max-w-[120px] font-geist"
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
                          {getLanguageDisplayText(
                            selectedLanguage.messageLanguage,
                          )}
                        </Text>
                        <Icon
                          as={ChevronRightIcon}
                          className="text-typography-600"
                        />
                      </HStack>
                    </Box>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setPreferenceTarget("second");
                      setShowLanguageBottomSheet(true);
                    }}
                  >
                    <Box className="flex flex-row items-center justify-between border-t border-gray-200 pt-3 pb-2">
                      <Text className="text-typography-900 font-geist flex-shrink">
                        {t("settings.language.secondPreference")}
                      </Text>
                      <HStack className="items-center gap-x-1 flex-shrink-0">
                        <Text
                          className="text-typography-600 max-w-[120px] font-geist"
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
                          {getLanguageDisplayText(
                            selectedLanguage.secondLanguage,
                          )}
                        </Text>
                        <Icon
                          as={ChevronRightIcon}
                          className="text-typography-600"
                        />
                      </HStack>
                    </Box>
                  </TouchableOpacity>
                </>
              )}
            </Box>
          </VStack>
          <TouchableOpacity
            onPress={openSystemNotificationSettings}
            className="w-full"
          >
            <VStack className="gap-y-2">
              <Text className="text-typography-900 font-geistMedium">
                {t("settings.notifications")}
              </Text>
              <Input
                className="border-[#D3D3D3] border border-solid rounded-lg data-[focus=true]:border-[#D3D3D3] w-full"
                size="xl"
                isReadOnly
                pointerEvents="none"
              >
                <InputField
                  className="text-black text-md"
                  value={t("settings.notificationSettings")}
                />
                <InputSlot className="mr-2">
                  <Icon as={ChevronRightIcon} className="text-typography-600" />
                </InputSlot>
              </Input>
            </VStack>
          </TouchableOpacity>
          {isInternal((user as { role?: Roles })?.role ?? []) && (
            <TouchableOpacity
              onPress={() => router.push("/project/[id]/feature-flags")}
              className="w-full"
            >
              <VStack className="gap-y-2">
                <Text className="text-typography-900 font-geistMedium">
                  Developer
                </Text>
                <Box className="flex flex-row items-center justify-between w-full border-[#D3D3D3] border border-solid rounded-lg bg-[#FFF] px-3 py-2.5">
                  <Box className="flex flex-row items-center gap-x-2">
                    <Icon as={Flag} className="text-typography-900" />
                    <Text className="text-typography-900 font-geist">
                      Feature Flags
                    </Text>
                  </Box>
                  <Icon as={ChevronRightIcon} className="text-typography-600" />
                </Box>
              </VStack>
            </TouchableOpacity>
          )}
          <VStack className="w-full flex flex-row gap-x-8 items-center justify-center mt-4">
            <Button
              size="md"
              variant="solid"
              action="primary"
              disabled={isLoading}
              onPress={handleSave}
            >
              <ButtonText className="text-white">
                {t("settings.save")}
              </ButtonText>
            </Button>
            <Button
              className="bg-white rounded-lg"
              variant="outline"
              action="negative"
              disabled={isLoading}
              onPress={logout}
            >
              <ButtonText className="text-red-500 font-geist">
                {t("settings.logout")}
              </ButtonText>
            </Button>
          </VStack>
          <VStack className="w-full items-center justify-center mt-4">
            <Text className="text-typography-900">
              {t("settings.appVersion")}
            </Text>
            <Text className="text-typography-500" size="sm">
              {Constants.expoConfig?.name} V{Constants.expoConfig?.version}
            </Text>
          </VStack>
          <VStack className="w-full items-center justify-center mt-4">
            <Link
              onPress={() =>
                Linking.openURL("https://www.on-site.io/bugreport")
              }
            >
              <LinkText>{t("settings.reportBug")}</LinkText>
            </Link>
          </VStack>
          <Button
            className="rounded-lg"
            variant="solid"
            action="negative"
            disabled={isLoading}
            onPress={async () => {
              await deleteAccount();
            }}
          >
            <ButtonText className="text-white font-geist">
              {t("settings.deleteAccount")}
            </ButtonText>
          </Button>
        </VStack>

        <Actionsheet
          isOpen={isActionSheetOpen}
          onClose={() => setIsActionSheetOpen(false)}
        >
          <ActionsheetBackdrop />
          <ActionsheetContent>
            <ActionsheetItem>
              <ActionsheetItemText className="text-typography-700 text-xl font-semibold">
                {t("settings.profile.editProfilePicture")}
              </ActionsheetItemText>
            </ActionsheetItem>
            <ActionsheetItem onPress={takePicture}>
              <Icon as={Camera} />
              <ActionsheetItemText className="text-typography-700">
                {t("settings.camera.takePhoto")}
              </ActionsheetItemText>
            </ActionsheetItem>
            <ActionsheetItem onPress={pickImageFromGallery}>
              <Icon as={ImageIcon} />
              <ActionsheetItemText className="text-typography-700">
                {t("settings.camera.chooseFromGallery")}
              </ActionsheetItemText>
            </ActionsheetItem>
            <ActionsheetItem onPress={() => setIsActionSheetOpen(false)}>
              <Icon as={CloseIcon} />
              <ActionsheetItemText className="text-typography-700">
                {t("settings.camera.cancel")}
              </ActionsheetItemText>
            </ActionsheetItem>
          </ActionsheetContent>
        </Actionsheet>
        <Modal
          style={{ width: width, height: height }}
          animationType="slide"
          visible={showLanguageBottomSheet}
          onRequestClose={() => {
            setShowLanguageBottomSheet(false);
            setPreferenceTarget(null);
          }}
          className="flex-1"
        >
          <Container
            as={Box}
            style={{
              width: width,
              height: height,
              paddingTop: insets.top,
            }}
            className="bg-[#F6F6F6] z-50"
          >
            <VStack className="gap-4">
              <HStack className="relative justify-center items-center">
                <TouchableOpacity
                  className="absolute left-0"
                  onPress={() => {
                    setShowLanguageBottomSheet(false);
                    setPreferenceTarget(null);
                  }}
                >
                  <Text className="color-tertiary-0" size="lg">
                    {t("settings.actions.cancel")}
                  </Text>
                </TouchableOpacity>
                <Text className="text-typography-900" size="xl">
                  {t("settings.languageSheet.title")}
                </Text>
              </HStack>
              <Text className="text-typography-500 text-sm">
                {t("settings.languageSheet.description")}
              </Text>
            </VStack>
            <Box>
              <InputCustom
                className="my-4 text-lg bg-[#EDEDED] rounded-lg"
                placeholder={t("search.placeholder")}
                size="lg"
                icon={SearchIcon}
                fieldProps={{
                  onChangeText: (text: string) => {
                    setSearchLanguage(text);
                  },
                }}
              />
            </Box>
            {preferenceTarget !== "inApp" && (
              <Text className="text-typography-700 mb-2">
                {t("settings.languageSheet.suggested")}
              </Text>
            )}
            <Box className="bg-white rounded-lg px-3 py-2">
              {LanguagesList.filter((language) =>
                language.name
                  .toLowerCase()
                  .includes(searchLanguage?.toLowerCase() || ""),
              ).map((language, index) => (
                <TouchableOpacity
                  onPress={() => {
                    if (preferenceTarget === "first") {
                      setSelectedLanguage({
                        ...selectedLanguage,
                        messageLanguage: language.code,
                      });
                    } else if (preferenceTarget === "second") {
                      setSelectedLanguage({
                        ...selectedLanguage,
                        secondLanguage: language.code,
                      });
                    } else if (preferenceTarget === "inApp") {
                      setSelectedLanguage({
                        ...selectedLanguage,
                        inAppLanguage: language.code,
                      });
                    }
                    setPreferenceTarget(null);
                    setShowLanguageBottomSheet(false);
                  }}
                  className={`flex flex-row items-center justify-between py-3 ${
                    index > 0 ? "border-t border-gray-200" : ""
                  }`}
                  key={language.code}
                >
                  <Text className="text-typography-700 ml-2">
                    {language.name}
                  </Text>
                  {isLanguageSelected(language) && (
                    <Icon as={CheckIcon} className="text-info-500" size="xl" />
                  )}
                </TouchableOpacity>
              ))}
            </Box>
          </Container>
        </Modal>
      </SafeAreaView>
      {(isLoading || isLoadingUser) && (
        <LoadingIndicator mode="light" overlay />
      )}
    </ScrollView>
  );
};
export default SettingsScreen;
