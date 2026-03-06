import type { Keyplan, Pin } from "@/api/keyplans";
import Logger from "@/api/Logger";
import { patchPhotoPin } from "@/api/photos";
import type { PatchPhotoPinRequest, PatchPhotoPinResponse } from "@/api/photos";
import AddToTaskSuccessNotification from "@/components/AddToTaskSuccessNotification";
import AddPinIcon from "@/components/svg/AddPinIcon";
import ListPlusIcon from "@/components/svg/ListPlusIcon";
import ShareIcon from "@/components/svg/ShareIcon";
import { tailwindColors } from "@/constants/Colors";
import { GET_KEY_PLAN } from "@/hooks/react-query/useGetKeyplan";
import { GET_PINS, useCreatePin } from "@/hooks/react-query/usePinQuery";
import type { GroupChannel } from "@/local_packages/chat/groupChannel";
import { ZoomableImageView } from "@/local_packages/uikit-react-native/src/components/FileViewer/FileViewerContent";
import type { SendbirdFileMessage } from "@/local_packages/uikit-utils/src";
import { projectState } from "@/recoil/projectState";
import { tempAtom } from "@/recoil/tempState";
import type { SelectedMediaItem } from "@/types/media";
import { jsonParseWithFallback } from "@/utils";
import { getViewUrlCached } from "@/utils/viewUrlCache";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format, isToday, isYesterday } from "date-fns";
import { BlurView } from "expo-blur";

import * as FileSystem from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import { router } from "expo-router";
import * as Sharing from "expo-sharing";
import { useVideoPlayer, VideoView } from "expo-video";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilValue, useSetRecoilState } from "recoil";
import CustomIcon from "./CustomIcon/CustomIcon";
import ExistingTaskModal from "./ExistingTaskModal";
import KeyplanSelectionModal from "./KeyplanSelectionModal";
import LoadingIndicator from "./LoadingIndicator";
import MultiPhotoGallery from "./MultiPhotoGallery";
import PinMapModal from "./PinMapModal";
import { Box } from "./ui/box";
import { HStack } from "./ui/hstack";
import { Text } from "./ui/text";
import { VStack } from "./ui/vstack";

type CustomImagePreviewModalProps = {
  imageUri: string;
  mediaType?: "image" | "video";
  senderName?: string;
  timestamp?: number | string;
  onClose: () => void;
  pin?: Pin;
  onPinPress?: () => void;
  fileMessage?: SendbirdFileMessage;
  channel?: GroupChannel;
  onMessageUpdated?: (updatedMessage: SendbirdFileMessage | null) => void;
  showPinButton?: boolean;
  galleryImages?: string[];
  /** URLs within galleryImages that are videos (used to show video player per item) */
  galleryVideoUrls?: string[];
  /** Map from display/thumbnail URL to actual playback URL for videos */
  galleryPlaybackUrls?: Record<string, string>;
  imageObjectKey?: string;
  onDelete?: () => void;
  isDeleting?: boolean;
};
const MODAL_CLOSE_DELAY = 300;
const formatMessageTimestamp = (
  timestamp: number | string,
  t: (key: string) => string,
): string => {
  let date: Date;
  if (typeof timestamp === "string") {
    // Check if it's an ISO string format (e.g., "2025-11-26T07:01:50")
    if (timestamp.includes("T")) {
      date = new Date(timestamp);
    } else {
      // Try parsing as number string
      const parsed = parseInt(timestamp, 10);
      date = isNaN(parsed) ? new Date(timestamp) : new Date(parsed);
    }
  } else {
    date = new Date(timestamp);
  }

  // Check if date is valid
  if (isNaN(date.getTime())) {
    return "";
  }

  const timeStr = format(date, "h:mm a"); // e.g., "11:52 AM"

  if (isToday(date)) {
    return `${t("common:time.today")} ${timeStr}`;
  }
  if (isYesterday(date)) {
    return `${t("common:time.yesterday")} ${timeStr}`;
  }
  return format(date, "MMM d, yyyy h:mm a");
};

const hasPin = (pin?: Pin): boolean => {
  return !!(pin && (pin.id || pin.keyplan_id));
};

const PIN_LINK_RETRY_DELAYS_MS = [300, 600, 900];

const waitFor = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const getNonEmptyString = (value: unknown): string | undefined => {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const buildPatchPhotoPinPayload = ({
  pinId,
  imageObjectKey,
  messageData,
}: {
  pinId: number;
  imageObjectKey?: string;
  messageData: Record<string, unknown>;
}): PatchPhotoPinRequest | null => {
  const cfImageId =
    getNonEmptyString(messageData.cfImageId) ||
    getNonEmptyString(messageData.cf_image_id);
  if (cfImageId) {
    return { pinId, cfImageId };
  }

  const providerMediaId =
    getNonEmptyString(messageData.providerMediaId) ||
    getNonEmptyString(messageData.provider_media_id);
  if (providerMediaId) {
    return { pinId, providerMediaId };
  }

  const objectKey =
    getNonEmptyString(imageObjectKey) ||
    getNonEmptyString(messageData.objectKey) ||
    getNonEmptyString(messageData.object_key) ||
    getNonEmptyString(messageData.s3ObjectKey);
  if (objectKey) {
    return { pinId, objectKey };
  }

  return null;
};

const patchPhotoPinWithRetry = async (
  payload: PatchPhotoPinRequest,
): Promise<PatchPhotoPinResponse> => {
  let response: PatchPhotoPinResponse = { affectedRows: 0 };
  let lastError: unknown = null;

  for (
    let attempt = 0;
    attempt <= PIN_LINK_RETRY_DELAYS_MS.length;
    attempt += 1
  ) {
    try {
      response = await patchPhotoPin(payload);
      const affectedRows = response.affectedRows;
      if (typeof affectedRows === "number" && affectedRows > 0) {
        return response;
      }
    } catch (error) {
      lastError = error;
    }

    if (attempt < PIN_LINK_RETRY_DELAYS_MS.length) {
      await waitFor(PIN_LINK_RETRY_DELAYS_MS[attempt] ?? 0);
    }
  }

  if (lastError) {
    throw lastError;
  }

  return {
    ...response,
    affectedRows: 0,
  };
};

const CustomImagePreviewModal = ({
  imageUri,
  mediaType = "image",
  senderName,
  timestamp,
  onClose,
  pin,
  onPinPress,
  fileMessage,
  channel,
  showPinButton = true,
  galleryImages = [],
  galleryVideoUrls = [],
  galleryPlaybackUrls = {},
  imageObjectKey,
  onDelete,
  isDeleting = false,
}: CustomImagePreviewModalProps) => {
  // Use window dimensions for iOS, screen dimensions for Android (to include navigation bar)
  const windowDimensions = useWindowDimensions();
  const { width, height } =
    Platform.OS === "android" ? Dimensions.get("screen") : windowDimensions;
  const safeAreaInsets = useSafeAreaInsets();
  const { t } = useTranslation("project");
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isTaskDropdownOpen, setIsTaskDropdownOpen] = useState(false);
  const [isTaskSelectionOpen, setIsTaskSelectionOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const project = useRecoilValue(projectState);
  const setTemp = useSetRecoilState(tempAtom);
  const createPinMutation = useCreatePin();
  const queryClient = useQueryClient();
  const [showSelectPlan, setShowSelectPlan] = useState(false);
  const [showPinPreview, setShowPinPreview] = useState(false);
  const [selectedKeyplan, setSelectedKeyplan] = useState<Keyplan | null>(null);
  const [showAddPin, setShowAddPin] = useState(false);
  const [isUIVisible, setIsUIVisible] = useState(true);
  const uiOpacity = useRef(new Animated.Value(1)).current;
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const isGallery = galleryImages && galleryImages.length > 1;
  const initialGalleryIndex =
    galleryImages && galleryImages.length > 1
      ? Math.max(0, galleryImages.indexOf(imageUri))
      : 0;
  const [currentGalleryIndex, setCurrentGalleryIndex] =
    useState(initialGalleryIndex);
  const [resolvedImageUri, setResolvedImageUri] = useState(imageUri);

  useEffect(() => {
    setResolvedImageUri(imageUri);
    if (!imageObjectKey) return;

    let cancelled = false;
    const sourceType = mediaType === "video" ? "media" : "photo";
    getViewUrlCached(imageObjectKey, sourceType)
      .then((response) => {
        if (!cancelled && response.url) {
          setResolvedImageUri(response.url);
        }
      })
      .catch((error) => {
        Logger.error("[ImagePreview] Failed to refresh presigned URL", error);
      });
    return () => {
      cancelled = true;
    };
  }, [imageUri, imageObjectKey, mediaType]);

  const currentImageUri = isGallery
    ? galleryImages[currentGalleryIndex] || resolvedImageUri
    : resolvedImageUri;
  const videoUrlSet = React.useMemo(
    () => new Set(galleryVideoUrls),
    [galleryVideoUrls],
  );
  const isVideo = isGallery
    ? videoUrlSet.has(currentImageUri)
    : mediaType === "video";
  const videoSource = isVideo
    ? galleryPlaybackUrls[currentImageUri] || currentImageUri
    : null;
  const activeMediaUri = isVideo && videoSource ? videoSource : currentImageUri;
  const videoPlayer = useVideoPlayer(videoSource, (player) => {
    player.loop = false;
  });

  useEffect(() => {
    if (videoPlayer && videoSource) {
      videoPlayer.play();
    }
  }, [videoPlayer, videoSource]);
  const [uploadedTaskName, setUploadedTaskName] = useState("");
  const [uploadedTaskId, setUploadedTaskId] = useState("");
  const displayTimestamp = timestamp
    ? formatMessageTimestamp(timestamp, t)
    : "";
  const displaySenderName = senderName || t("imagePreview.unknownSender");

  // Get the index when imageUri changes (choose other image)
  useEffect(() => {
    if (isGallery && galleryImages) {
      const index = galleryImages.findIndex((url) => url === imageUri);
      if (index >= 0 && index !== currentGalleryIndex) {
        setCurrentGalleryIndex(index);
      }
    }
  }, [imageUri, galleryImages]);

  useEffect(() => {
    Animated.timing(uiOpacity, {
      toValue: isUIVisible ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [isUIVisible, uiOpacity]);

  const handlePinToPlan = () => {
    setShowSelectPlan(true);
  };

  const handleKeyplanSelect = (keyplan: Keyplan) => {
    setSelectedKeyplan(keyplan);
    setShowSelectPlan(false);
    setShowAddPin(true);
  };

  const { mutate: createPin, isPending: isCreatingPin } = useMutation({
    retry: 2,
    retryDelay: 1000,
    mutationFn: async ({ coordinate }: { coordinate: Pin }) => {
      if (!coordinate) {
        return null;
      }
      // Create pin
      const pinResponse = await createPinMutation.mutateAsync({
        coordinate,
        taskId: "",
        keyplanId: coordinate.keyplan_id,
      });
      // Remove query string (e.g., ?auth=...) before extracting extension
      // Link existing uploaded image (by object key) to the newly created pin.
      const pinId = pinResponse?.pin?.insertId;
      const currentData = jsonParseWithFallback(
        fileMessage?.data,
        {},
      ) as Record<string, unknown>;

      if (!project) {
        throw new Error("Project is required for pin creation");
      }

      if (pinId) {
        const pinLinkPayload = buildPatchPhotoPinPayload({
          pinId,
          imageObjectKey,
          messageData: currentData,
        });

        if (pinLinkPayload) {
          const linkResponse = await patchPhotoPinWithRetry(pinLinkPayload);
          if (linkResponse.affectedRows === 0) {
            Logger.log(
              "[ImagePreview] patchPhotoPin affectedRows=0 after retries, refreshing pins",
              {
                pinId,
              },
            );
            await queryClient.invalidateQueries({ queryKey: [GET_PINS] });
            await queryClient.refetchQueries({ queryKey: [GET_PINS] });
          }
        }
      }
      // Update message data with pin if fileMessage and channel are provided
      if (fileMessage && channel) {
        // Merge with existing data to preserve other properties (e.g., transcript, task, etc.)
        const pinData = {
          ...coordinate,
          keyplan_id: coordinate.keyplan_id,
          id: pinResponse?.pin?.insertId,
        };
        const updatedData = {
          ...currentData,
          pin: pinData,
        };
        await channel.updateUserMessage(fileMessage.messageId, {
          data: JSON.stringify(updatedData),
        });
      }
      return coordinate;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [GET_KEY_PLAN] });
      queryClient.invalidateQueries({ queryKey: [GET_PINS] });
      setShowAddPin(false);
      setSelectedKeyplan(null);

      onClose();
    },
    onError: (error) => {
      Logger.log(error);
      Alert.alert(
        t("error") || "Error",
        t("failedToCreatePin") || "Failed to create pin",
      );
    },
  });

  const handlePinPress = () => {
    if (hasPin(pin)) {
      setShowPinPreview(true);
    } else if (onPinPress) {
      onPinPress();
    }
  };

  const handlePinConfirm = (pin: Pin) => {
    createPin({ coordinate: pin });
  };

  const handleTask = () => {
    setIsTaskDropdownOpen(!isTaskDropdownOpen);
  };

  const handleCreateNewTask = () => {
    setIsTaskDropdownOpen(false);

    // Set image in temp state for the create task screen
    const tempData: any = {
      taskImage: {
        uri: imageUri,
        fileName: `task-image-${Date.now()}.jpg`,
        type: "image/jpeg",
      },
    };

    // Use a string identifier that the create-edit-todo screen can interpret
    // This ensures only serializable data is persisted to MMKV
    tempData.onNextPressAction = channel ? "goBack" : "clearTemp";

    setTemp((prev) => ({
      ...prev,
      ...tempData,
    }));

    // Close modal and navigate after a small delay to ensure state is set
    onClose();

    // Use setTimeout to ensure modal close animation doesn't block navigation
    setTimeout(() => {
      router.push("/create-edit-todo");
    }, MODAL_CLOSE_DELAY);
  };

  const handleAddToExistingTask = () => {
    setIsTaskDropdownOpen(false);
    setIsTaskSelectionOpen(true);
  };

  const handleUploadSuccess = (taskName: string, taskId: string) => {
    setUploadedTaskName(taskName);
    setUploadedTaskId(taskId);
    setIsTaskSelectionOpen(false);
  };

  useEffect(() => {
    let timer: NodeJS.Timeout;

    if (!isTaskSelectionOpen && uploadedTaskName) {
      timer = setTimeout(() => {
        setShowSuccessModal(true);
      }, 300);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isTaskSelectionOpen, uploadedTaskName]);

  const handleDoneSuccess = () => {
    setShowSuccessModal(false);
    setUploadedTaskName("");
    setUploadedTaskId("");
  };

  const handleShowTask = () => {
    setShowSuccessModal(false);
    onClose();
    router.push({
      pathname: "/create-edit-todo",
      params: { taskId: uploadedTaskId },
    });
  };
  const handleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const handleDownload = async () => {
    if (isDownloading) {
      return;
    }

    try {
      setIsDownloading(true);
      const { status: currentStatus } =
        await MediaLibrary.getPermissionsAsync();
      let finalStatus = currentStatus;
      if (currentStatus !== "granted") {
        const { status: requestedStatus } =
          await MediaLibrary.requestPermissionsAsync();
        finalStatus = requestedStatus;
      }
      if (finalStatus !== "granted") {
        Alert.alert(
          t("imagePreview.permissionRequiredTitle"),
          t("imagePreview.permissionRequiredMessage"),
        );
        return;
      }

      const ext = isVideo ? "mp4" : "jpg";
      const fileUri = `${FileSystem.cacheDirectory}media_${Date.now()}.${ext}`;
      const { uri } = await FileSystem.downloadAsync(activeMediaUri, fileUri);
      await MediaLibrary.saveToLibraryAsync(uri);

      Alert.alert(
        t("imagePreview.success"),
        isVideo
          ? t("imagePreview.downloadVideoSuccess")
          : t("imagePreview.downloadSuccess"),
      );
      setIsMenuOpen(false);
    } catch (error) {
      Logger.error("Error downloading image:", error);
      Alert.alert(t("error"), t("imagePreview.downloadError"));
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDelete = () => {
    setIsMenuOpen(false);
    if (onDelete) {
      onDelete();
    }
  };

  const handleShare = async () => {
    try {
      if (!(await Sharing.isAvailableAsync())) {
        return;
      }
      const ext = isVideo ? "mp4" : "jpg";
      const mimeType = isVideo ? "video/mp4" : "image/jpeg";
      const fileUri = `${FileSystem.cacheDirectory}media_${Date.now()}.${ext}`;
      const { uri } = await FileSystem.downloadAsync(activeMediaUri, fileUri);

      await Sharing.shareAsync(uri, {
        mimeType,
        dialogTitle: t("imagePreview.shareImageTitle"),
      });
    } catch (error) {
      Logger.log(error);
    }
  };

  const handleImageTap = () => {
    setIsUIVisible((prev) => !prev);
    setIsMenuOpen(false);
    setIsTaskDropdownOpen(false);
  };

  return (
    <Modal
      visible
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
      onDismiss={onClose}
      statusBarTranslucent
      presentationStyle={Platform.OS === "ios" ? "fullScreen" : undefined}
    >
      <Box
        className="bg-black"
        style={[
          StyleSheet.absoluteFillObject,
          {
            width,
            height,
          },
        ]}
      >
        {/* Header */}
        <Animated.View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 50,
            opacity: uiOpacity,
            paddingTop: safeAreaInsets.top,
            backgroundColor: tailwindColors.secondary[100],
          }}
          pointerEvents={isUIVisible ? "auto" : "none"}
        >
          <Box
            style={{
              backgroundColor: tailwindColors.secondary[100],
            }}
          >
            <HStack
              className="items-center justify-between px-4 py-3"
              style={{ minHeight: 56 }}
            >
              {/* Back Button */}
              <TouchableOpacity
                onPress={() => {
                  onClose();
                }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons
                  name="chevron-back"
                  size={28}
                  color={tailwindColors.typography[900]}
                />
              </TouchableOpacity>

              {/* User Info */}
              <VStack className="flex-1 items-center mx-4">
                <Text
                  className="text-[#181718] font-medium text-lg"
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {displaySenderName}
                </Text>
                {displayTimestamp && (
                  <Text className="text-primary-200 font-normal text-sm">
                    {displayTimestamp}
                  </Text>
                )}
              </VStack>

              {/* Menu Button */}
              <TouchableOpacity
                onPress={handleMenu}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons
                  name="ellipsis-vertical-outline"
                  size={24}
                  color="#000"
                />
              </TouchableOpacity>
            </HStack>
          </Box>
        </Animated.View>

        {isMenuOpen && isUIVisible && (
          <>
            <Box
              className="absolute bg-white rounded-lg z-[100] border border-[#E6E6E6] p-1"
              style={{
                top: safeAreaInsets.top + 55,
                right: 20,
                minWidth: 180,
                shadowColor: "#000",
                shadowOffset: {
                  width: 0,
                  height: 2,
                },
                shadowOpacity: 0.1,
                shadowRadius: 3.84,
                elevation: 2,
              }}
            >
              <TouchableOpacity
                onPress={handleDownload}
                className="flex-row items-center px-4 py-3"
                activeOpacity={0.7}
                disabled={isDownloading}
              >
                <Image
                  source={require("@/local_packages/uikit-react-native-foundation/src/assets/icon/icon_download.png")}
                  style={{
                    width: 16,
                    height: 16,
                    marginRight: 12,
                    tintColor: isDownloading ? "#9CA3AF" : "#000",
                  }}
                />
                <Text
                  className="text-base font-normal"
                  style={{
                    color: isDownloading
                      ? "#9CA3AF"
                      : tailwindColors.typography[900],
                  }}
                >
                  {t("imagePreview.download")}
                </Text>
                {isDownloading && (
                  <ActivityIndicator
                    size="small"
                    color="#000"
                    style={{ marginLeft: 8 }}
                  />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                disabled={!onDelete || isDeleting}
                onPress={handleDelete}
                className="flex-row items-center px-4 py-3"
                activeOpacity={0.7}
              >
                <Image
                  source={require("@/local_packages/uikit-react-native-foundation/src/assets/icon/icon_delete.png")}
                  style={{
                    width: 16,
                    height: 16,
                    marginRight: 12,
                    tintColor: isDeleting ? "#9CA3AF" : "#E63535",
                  }}
                />
                <Text
                  className="text-base font-normal"
                  style={{ color: isDeleting ? "#9CA3AF" : "#E63535" }}
                >
                  {t("imagePreview.delete")}
                </Text>
                {isDeleting && (
                  <ActivityIndicator
                    size="small"
                    color="#E63535"
                    style={{ marginLeft: 8 }}
                  />
                )}
              </TouchableOpacity>
            </Box>
          </>
        )}

        {/* Task Dropdown */}
        {isTaskDropdownOpen && isUIVisible && (
          <>
            <Box
              className="absolute bg-white rounded-lg z-[100] border border-[#E6E6E6] p-1"
              style={{
                bottom: safeAreaInsets.bottom + 60,
                right: 18,
                minWidth: 200,
                shadowColor: "#000",
                shadowOffset: {
                  width: 0,
                  height: 2,
                },
                shadowOpacity: 0.1,
                shadowRadius: 3.84,
                elevation: 2,
              }}
            >
              <Pressable
                onPress={handleCreateNewTask}
                className="flex-row items-center px-4 py-3"
              >
                <Ionicons
                  name="add"
                  size={16}
                  style={{ marginRight: 8, color: "#525252" }}
                />
                <Text className="text-base font-normal text-[#525252]">
                  {t("createNewTask")}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleAddToExistingTask}
                className="flex-row items-center px-4 py-3"
              >
                <ListPlusIcon size={16} />
                <Text className="text-base font-normal ml-2 text-[#525252]">
                  {t("addToExistingTask")}
                </Text>
              </Pressable>
            </Box>
          </>
        )}

        {/* Media Content */}
        <Box style={StyleSheet.absoluteFillObject}>
          {isVideo ? (
            <View style={[StyleSheet.absoluteFillObject, { zIndex: 1 }]}>
              <VideoView
                player={videoPlayer}
                style={{ width: "100%", height: "100%" }}
                nativeControls
                contentFit="contain"
                allowsPictureInPicture={false}
              />
            </View>
          ) : (
            <ZoomableImageView
              style={StyleSheet.absoluteFillObject}
              source={{ uri: currentImageUri }}
              resizeMode="contain"
              onLoadEnd={() => {}}
              zoomProps={{
                minZoom: 0.2,
                maxZoom: 4,
                animatePin: false,
              }}
              onPress={handleImageTap}
            />
          )}
        </Box>

        {/* Pin Overlay - hidden for videos */}
        {showPinButton && !isVideo && (
          <Animated.View
            style={{
              position: "absolute",
              top: 152,
              right: 16,
              zIndex: 50,
              opacity: uiOpacity,
            }}
            pointerEvents={isUIVisible ? "auto" : "none"}
          >
            {pin && pin.id !== undefined && pin.id !== null && pin.id !== 1 ? (
              <TouchableOpacity
                onPress={handlePinPress}
                style={{
                  width: 127,
                  height: 93,
                }}
              >
                <Image
                  source={require("@/assets/images/pin-to-plan.png")}
                  style={{ width: 127, height: 93 }}
                />
              </TouchableOpacity>
            ) : (
              <View
                style={{
                  borderRadius: 8,
                  width: 127,
                  height: 93,
                  borderWidth: 2,
                  borderStyle: "dashed",
                  borderColor: "white",
                }}
              >
                <BlurView
                  intensity={5}
                  tint="light"
                  style={{
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: 6,
                    overflow: "hidden",
                    height: "100%",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "rgba(255, 255, 255, 0.8)",
                  }}
                >
                  <TouchableOpacity
                    onPress={handlePinToPlan}
                    activeOpacity={0.8}
                  >
                    <VStack className="items-center gap-1.5">
                      <AddPinIcon size={24} color="#000" />
                      <Text className="text-primary-500 text-lg font-medium">
                        {t("imagePreview.pinToPlan")}
                      </Text>
                    </VStack>
                  </TouchableOpacity>
                </BlurView>
              </View>
            )}
          </Animated.View>
        )}

        {isGallery && (
          <Animated.View
            className="absolute bottom-32 left-4 right-4 z-10"
            style={{ opacity: uiOpacity }}
            pointerEvents={isUIVisible ? "auto" : "none"}
          >
            <MultiPhotoGallery
              photos={galleryImages.map(
                (uri) =>
                  ({
                    uri,
                    width: 0,
                    height: 0,
                  }) as SelectedMediaItem,
              )}
              currentPhotoIndex={currentGalleryIndex}
              onSelectPhoto={(index) => {
                setCurrentGalleryIndex(index);
              }}
              showDeleteIcon={false}
              dimOnSelect={false}
            />
          </Animated.View>
        )}

        {/* Footer */}
        <Animated.View
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 50,
            opacity: uiOpacity,
            paddingBottom: safeAreaInsets.bottom,
            backgroundColor: tailwindColors.secondary[100],
          }}
          pointerEvents={isUIVisible ? "auto" : "none"}
        >
          <HStack
            className="items-center py-4 px-8 justify-between border-1 border-t border-[#D3D3D3]"
            style={{ minHeight: 64 }}
          >
            {/* Share Button */}
            <TouchableOpacity
              onPress={handleShare}
              className="flex-row items-center gap-1"
            >
              <ShareIcon size={24} color="#000" />
              <Text className="text-typography-900 text-lg font-medium">
                {t("share")}
              </Text>
            </TouchableOpacity>

            {/* Task Button */}
            <TouchableOpacity
              onPress={handleTask}
              className="flex-row items-center gap-1"
            >
              <CustomIcon name="circle-check-big" size={24} color="black" />
              <Text className="text-typography-900 text-lg font-medium">
                {t("taskTitle")}
              </Text>
            </TouchableOpacity>
          </HStack>
        </Animated.View>
      </Box>
      {/* Keyplan Selection Modal */}
      <KeyplanSelectionModal
        visible={showSelectPlan}
        onClose={() => setShowSelectPlan(false)}
        onSelectKeyplan={handleKeyplanSelect}
      />
      {hasPin(pin) && (
        <PinMapModal
          mode="view"
          visible={showPinPreview}
          pin={pin!}
          onClose={() => setShowPinPreview(false)}
        />
      )}

      {selectedKeyplan && (
        <PinMapModal
          mode="edit"
          visible={showAddPin}
          keyplan={selectedKeyplan}
          onClose={() => {
            setShowAddPin(false);
            setSelectedKeyplan(null);
          }}
          onConfirm={handlePinConfirm}
        />
      )}

      {(isCreatingPin || isDeleting) && (
        <LoadingIndicator mode="light" overlay />
      )}

      {isTaskSelectionOpen && (
        <ExistingTaskModal
          isTaskSelectionOpen={isTaskSelectionOpen}
          setIsTaskSelectionOpen={setIsTaskSelectionOpen}
          imageUri={imageUri}
          onShowSuccessModal={handleUploadSuccess}
        />
      )}
      {!isTaskSelectionOpen && showSuccessModal && (
        <AddToTaskSuccessNotification
          onDone={handleDoneSuccess}
          onShowTask={handleShowTask}
          taskName={uploadedTaskName}
        />
      )}
    </Modal>
  );
};

export default CustomImagePreviewModal;
