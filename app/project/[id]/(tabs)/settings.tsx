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
import { HStack } from "@/components/ui/hstack";
import { CloseIcon, Icon, SearchIcon } from "@/components/ui/icon";
import { Input, InputField } from "@/components/ui/input";
import { Link, LinkText } from "@/components/ui/link";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import type { LanguageCode } from "@/constants/Languages";
import {
  Languages as LanguagesList,
  normalizeLanguageFields,
} from "@/constants/Languages";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { authState } from "@/recoil/authAtom";
import { languageState } from "@/recoil/languageAtom";
import { projectState } from "@/recoil/projectState";
import { taskState } from "@/recoil/taskState";
import { performLogout } from "@/utils/logout";
import type { Roles } from "@/utils/roles";
import { isInternal } from "@/utils/roles";
import { AntDesign, Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import type { FileType } from "@sendbird/uikit-react-native";
import { useConnection, useSendbirdChat } from "@sendbird/uikit-react-native";
import { useQueryClient } from "@tanstack/react-query";
import classNames from "classnames";
import type { CameraType } from "expo-camera";
import { CameraView, useCameraPermissions } from "expo-camera";
import Constants from "expo-constants";
import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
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
  const [editingDisplayName, setEditingDisplayName] = useState<string>("");
  const [showDisplayNameSheet, setShowDisplayNameSheet] = useState(false);
  const insets = useSafeAreaInsets();
  const [showLanguageBottomSheet, setShowLanguageBottomSheet] = useState(false);
  const [preferenceTarget, setPreferenceTarget] = useState<
    "first" | "second" | "inApp" | null
  >(null);
  // Tracks the highlighted (but not yet saved) selection for first/second preference
  const [pendingLanguage, setPendingLanguage] = useState<LanguageCode | null>(
    null,
  );

  const isLanguageSelected = (language: {
    name: string;
    code: string;
  }): boolean => {
    if (preferenceTarget === "first") {
      return (
        (pendingLanguage ?? selectedLanguage.messageLanguage) === language.code
      );
    } else if (preferenceTarget === "second") {
      return (
        (pendingLanguage ?? selectedLanguage.secondLanguage) === language.code
      );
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

  const [searchLanguage, setSearchLanguage] = useState<string | null>(null);

  const takePicture = async () => {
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

      const fileInfo = await FileSystem.getInfoAsync(photo?.uri || "", {
        size: true,
      });
      const fileExtension = photo?.uri?.split(".").pop()?.toLowerCase();
      const fileType =
        fileExtension === "jpg" || fileExtension === "jpeg"
          ? "image/jpeg"
          : "image/png";

      const newFile = {
        uri: photo?.uri || "",
        name: "avatar.jpg",
        size: fileInfo.exists ? fileInfo.size : 0,
        type: fileType,
      } as unknown as FileType;

      setShowCamera(false);
      await saveAvatar(photo?.uri || "", newFile);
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

      const asset = result.assets[0];
      if (!asset) {
        setIsActionSheetOpen(false);
        return;
      }

      const newFile = {
        uri: asset.uri,
        name: asset.fileName,
        size: asset.fileSize,
        type: asset.mimeType,
      } as FileType;

      setIsActionSheetOpen(false);
      await saveAvatar(asset.uri, newFile);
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

  // Auto-save avatar immediately after selection/capture
  const saveAvatar = async (newAvatarUri: string, newFile: FileType) => {
    setIsLoading(true);
    try {
      const updatedSendbirdUser = await updateCurrentUserInfo(
        displayName,
        newFile,
      );
      await updateUser({
        display_name: displayName,
        profile_url: updatedSendbirdUser.profileUrl,
        configurations: { ...selectedLanguage },
      });
      setAvatarUri(newAvatarUri);
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    } catch (error) {
      Alert.alert(tErrors("general.error"), (error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-save display name when confirmed in the edit bottom sheet
  const saveDisplayNameChanges = async () => {
    setShowDisplayNameSheet(false);
    setIsLoading(true);
    try {
      await updateUser({
        display_name: editingDisplayName,
        profile_url: currentUser?.profileUrl,
        configurations: { ...selectedLanguage },
      });
      setDisplayName(editingDisplayName);
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    } catch (error) {
      Alert.alert(tErrors("general.error"), (error as Error).message);
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-save language preferences whenever they change
  const saveLanguagePreferences = async (
    newLanguage: typeof selectedLanguage,
  ) => {
    try {
      await updateUser({
        display_name: displayName,
        profile_url: currentUser?.profileUrl,
        configurations: { ...newLanguage },
      });
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    } catch (error) {
      Alert.alert(tErrors("general.error"), (error as Error).message);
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

  // Full name from backend user data (first + last name)
  const headerName = userInfo
    ? `${userInfo.first_name ?? ""} ${userInfo.last_name ?? ""}`.trim() ||
      userInfo.display_name
    : displayName || currentUser?.nickname;

  // Phone number from backend user data.
  const phoneNumber = userInfo?.phone_number;

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <SafeAreaView className="flex-1">
        <VStack className="gap-y-4 w-full h-full flex items-center px-6 pt-8">
          {/* Profile avatar — tap to change photo */}
          <TouchableOpacity onPress={() => setIsActionSheetOpen(true)}>
            <CustomAvatar
              profileUrl={
                avatarUri ||
                currentUser?.profileUrl ||
                userInfo?.profile_url ||
                ""
              }
              userName={currentUser?.nickname || userInfo?.display_name || ""}
              size="lg"
              className="w-[150px] h-[150px] border border-gray-300"
            />
          </TouchableOpacity>

          {/* Name and phone number */}
          <VStack className="items-center mb-2 pt-4">
            <Text className="text-typography-900 font-geistBold text-2xl">
              {headerName}
            </Text>
            {phoneNumber ? (
              <Text className="text-typography-500 text-md mt-0.5">
                {phoneNumber}
              </Text>
            ) : // TODO: Phone number placeholder — userInfo.phone_number is currently
            // unavailable. Uncomment the line below once the API returns it.
            // <Text className="text-typography-500 text-sm mt-0.5">—</Text>
            null}
          </VStack>

          {/* Display Name — tappable row that opens the edit sheet */}
          <VStack className="gap-y-2 w-full">
            <Text className="text-typography-900 font-geistMedium">
              {t("settings.profile.displayName")}
            </Text>
            <TouchableOpacity
              onPress={() => {
                setEditingDisplayName(
                  displayName || currentUser?.nickname || "",
                );
                setShowDisplayNameSheet(true);
              }}
            >
              <Box className="flex flex-row items-center justify-between w-full border-[#D3D3D3] border border-solid rounded-xl bg-white px-3 py-3">
                <Text className="text-typography-900 font-geist">
                  {displayName || currentUser?.nickname || "--"}
                </Text>
                <Icon as={ChevronRightIcon} className="text-typography-600" />
              </Box>
            </TouchableOpacity>
          </VStack>

          {/* Language section */}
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
              <Box className="flex flex-column justify-between w-full border-[#D3D3D3] border border-solid rounded-xl bg-[#FFF] px-3 py-2.5 ">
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
            <Box className="flex flex-column justify-between w-full border-[#D3D3D3] border border-solid rounded-xl bg-[#FFF] px-3 py-2.5 mt-1">
              <Box className="flex flex-row items-center justify-between w-full pb-2">
                <Box className="flex flex-row items-center gap-x-2">
                  <Icon as={Mic} />
                  <Text className="text-typography-900 font-geist">
                    {t("settings.language.voiceTranscription")}
                  </Text>
                </Box>
                <Switch
                  size="sm"
                  value={selectedLanguage.voiceLanguage}
                  onValueChange={(value) => {
                    const newLang = {
                      ...selectedLanguage,
                      voiceLanguage: value,
                    };
                    setSelectedLanguage(newLang);
                    saveLanguagePreferences(newLang);
                  }}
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
                  size="sm"
                  value={!!selectedLanguage.messageLanguage}
                  onValueChange={(value) => {
                    const newLang = {
                      ...selectedLanguage,
                      messageLanguage: (value
                        ? "en"
                        : null) as LanguageCode | null,
                      secondLanguage: (value
                        ? "zh-CN"
                        : null) as LanguageCode | null,
                    };
                    setSelectedLanguage(newLang);
                    saveLanguagePreferences(newLang);
                  }}
                  trackColor={{ false: "#E5E5E5", true: "#0DA6F2" }}
                  thumbColor="#FBFBFB"
                  ios_backgroundColor="#E5E5E5"
                />
              </Box>
              {selectedLanguage.messageLanguage && (
                <>
                  <TouchableOpacity
                    onPress={() => {
                      setPendingLanguage(selectedLanguage.messageLanguage);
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
                      setPendingLanguage(selectedLanguage.secondLanguage);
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

          {/* Permissions section (replaces Notification settings) */}
          <TouchableOpacity
            onPress={openSystemNotificationSettings}
            className="w-full"
          >
            <VStack className="gap-y-2">
              <Text className="text-typography-900 font-geistMedium">
                Permissions
              </Text>
              <Box className="flex flex-row items-center justify-between w-full border-[#D3D3D3] border border-solid rounded-xl bg-white px-3 py-3">
                <Text className="text-typography-900 font-geist">
                  Permissions settings
                </Text>
                <Icon as={ChevronRightIcon} className="text-typography-600" />
              </Box>
            </VStack>
          </TouchableOpacity>

          {/* Feature flags — do not modify this logic */}
          {isInternal((user as { role?: Roles })?.role ?? []) && (
            <TouchableOpacity
              onPress={() => router.push("/project/[id]/feature-flags")}
              className="w-full"
            >
              <VStack className="gap-y-2">
                <Text className="text-typography-900 font-geistMedium">
                  Developer
                </Text>
                <Box className="flex flex-row items-center justify-between w-full border-[#D3D3D3] border border-solid rounded-xl bg-[#FFF] px-3 py-2.5">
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

          {/* Logout */}
          <Box className="w-full items-center mt-4">
            <Button
              className="bg-white rounded-xl"
              variant="outline"
              action="negative"
              disabled={isLoading}
              onPress={logout}
            >
              <ButtonText className="text-red-500 font-geist">
                {t("settings.logout")}
              </ButtonText>
            </Button>
          </Box>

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
            className="rounded-xl"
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

        {/* Photo action sheet */}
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

        {/* Display Name edit bottom sheet */}
        <Modal
          style={{ width: width, height: height }}
          animationType="slide"
          visible={showDisplayNameSheet}
          onRequestClose={() => setShowDisplayNameSheet(false)}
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
                  onPress={() => setShowDisplayNameSheet(false)}
                >
                  <Text className="color-tertiary-0" size="lg">
                    {t("settings.actions.cancel")}
                  </Text>
                </TouchableOpacity>
                <Text className="text-typography-900" size="xl">
                  {t("settings.profile.displayName")}
                </Text>
                <TouchableOpacity
                  className="absolute right-0"
                  onPress={saveDisplayNameChanges}
                >
                  <Text className="color-tertiary-0" size="lg">
                    {t("settings.save")}
                  </Text>
                </TouchableOpacity>
              </HStack>
            </VStack>
            <Input
              className="border-[#D3D3D3] rounded-xl data-[focus=true]:border-[#D3D3D3] border border-solid w-full mt-6"
              size="xl"
            >
              <InputField
                placeholder={t("settings.profile.displayName")}
                className="text-black text-md bg-[#FFF]"
                value={editingDisplayName}
                onChangeText={(text: string) => setEditingDisplayName(text)}
                autoFocus
              />
            </Input>
          </Container>
        </Modal>

        {/* Language selection bottom sheet */}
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
                    setPendingLanguage(null);
                  }}
                >
                  <Text className="color-tertiary-0" size="lg">
                    {t("settings.actions.cancel")}
                  </Text>
                </TouchableOpacity>
                <Text className="text-typography-900" size="xl">
                  {t("settings.languageSheet.title")}
                </Text>
                {(preferenceTarget === "first" ||
                  preferenceTarget === "second") && (
                  <TouchableOpacity
                    className="absolute right-0"
                    onPress={() => {
                      if (!pendingLanguage) return;
                      const newLang = {
                        ...selectedLanguage,
                        ...(preferenceTarget === "first"
                          ? { messageLanguage: pendingLanguage }
                          : { secondLanguage: pendingLanguage }),
                      };
                      setSelectedLanguage(newLang);
                      saveLanguagePreferences(newLang);
                      setShowLanguageBottomSheet(false);
                      setPreferenceTarget(null);
                      setPendingLanguage(null);
                    }}
                  >
                    <Text className="color-tertiary-0" size="lg">
                      {t("settings.save")}
                    </Text>
                  </TouchableOpacity>
                )}
              </HStack>
              <Text className="text-typography-500 text-sm">
                {t("settings.languageSheet.description")}
              </Text>
            </VStack>
            <Box>
              <InputCustom
                className="my-4 text-lg bg-[#EDEDED] rounded-xl"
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
            <Box className="bg-white rounded-xl px-3 py-2">
              {LanguagesList.filter((language) =>
                language.name
                  .toLowerCase()
                  .includes(searchLanguage?.toLowerCase() || ""),
              ).map((language, index) => (
                <TouchableOpacity
                  onPress={() => {
                    if (
                      preferenceTarget === "first" ||
                      preferenceTarget === "second"
                    ) {
                      // Just stage the selection — Save button commits it
                      setPendingLanguage(language.code as LanguageCode);
                    } else if (preferenceTarget === "inApp") {
                      const newLang = {
                        ...selectedLanguage,
                        inAppLanguage: language.code as LanguageCode,
                      };
                      setSelectedLanguage(newLang);
                      saveLanguagePreferences(newLang);
                      setPreferenceTarget(null);
                      setShowLanguageBottomSheet(false);
                    }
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
