import { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  Alert,
  InteractionManager,
  Platform,
  Pressable,
  Share,
  TouchableOpacity,
  View,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system";
import { Image } from "expo-image";
import * as Sharing from "expo-sharing";
import { Download, Share2 } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useRecoilState } from "recoil";
import Animated, { FadeOut, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Logger from "@/api/Logger";
import LoadingIndicator from "@/components/LoadingIndicator";
import { Box } from "@/components/ui/box";
import { Button, ButtonText } from "@/components/ui/button";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import { exportedFileState } from "@/recoil/exportFileState";

import type { SharingOptions } from "expo-sharing";

type ExportModalAction = "shareLink" | "download" | null;
type PendingShareRequest = {
  uri: string;
  options: SharingOptions;
};

const ExportReadyModal = () => {
  const { t } = useTranslation("project");
  const [exportedFile, setExportedFile] = useRecoilState(exportedFileState);
  const insets = useSafeAreaInsets();
  const [showExportModal, setShowExportModal] = useState(false);
  const [pendingExportAction, setPendingExportAction] =
    useState<ExportModalAction>(null);
  const [showDownloadProgress, setShowDownloadProgress] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const actionHandledRef = useRef(false);
  const pendingShareRef = useRef<PendingShareRequest | null>(null);
  const isSharingRef = useRef(false);
  const lastAppStateRef = useRef(AppState.currentState);
  const reopenTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const downloadResumableRef = useRef<FileSystem.DownloadResumable | null>(
    null,
  );

  useEffect(() => {
    if (exportedFile.presigned_url !== "" && exportedFile.isPending) {
      setExportedFile((previousState) => ({
        ...previousState,
        isPending: false,
      }));
      setShowExportModal(true);
    }
  }, [exportedFile.isPending, exportedFile.presigned_url, setExportedFile]);

  const shareExportLink = useCallback(
    async (presignedUrl: string): Promise<void> => {
      try {
        const shareMessage = t("progressReport.shareMessage", {
          url: presignedUrl,
        });
        await Share.share(
          Platform.OS === "ios"
            ? { message: shareMessage }
            : {
                message: shareMessage,
                title: t("progressReport.shareTitle"),
              },
        );
      } catch (error) {
        Alert.alert(
          t("progressReport.sharingError"),
          t("progressReport.sharingErrorMessage"),
        );
      }
    },
    [t],
  );

  const runShareSheet = useCallback(
    async (request: PendingShareRequest): Promise<void> => {
      if (isSharingRef.current) {
        return;
      }
      isSharingRef.current = true;
      try {
        await Sharing.shareAsync(request.uri, request.options);
      } catch (error) {
        Logger.error("Error sharing export:", error);
      } finally {
        isSharingRef.current = false;
        setPendingExportAction(null);
        setShowExportModal(false);
        setShowDownloadProgress(false);
        pendingShareRef.current = null;
        actionHandledRef.current = false;
      }
    },
    [],
  );

  const requestShareSheet = useCallback(
    async (uri: string, options: SharingOptions): Promise<void> => {
      const request = { uri, options };
      if (AppState.currentState === "active") {
        await runShareSheet(request);
        return;
      }
      pendingShareRef.current = request;
    },
    [runShareSheet],
  );

  const startDownload = useCallback(
    async (presignedUrl: string): Promise<void> => {
      try {
        const timestamp = Date.now();
        const fileUri =
          FileSystem.cacheDirectory + `progress-report-${timestamp}.zip`;

        setDownloadProgress(0);
        setShowDownloadProgress(true);

        let result: FileSystem.FileSystemDownloadResult | undefined;

        if (Platform.OS === "ios") {
          result = await FileSystem.downloadAsync(presignedUrl, fileUri, {
            headers: {
              Accept: "*/*",
            },
          });
          setDownloadProgress(1);
        } else {
          const progressCallback = (
            progressEvent: FileSystem.DownloadProgressData,
          ) => {
            const progress =
              progressEvent.totalBytesExpectedToWrite > 0
                ? progressEvent.totalBytesWritten /
                  progressEvent.totalBytesExpectedToWrite
                : 0;
            setDownloadProgress(progress);
          };

          const downloadResumable = FileSystem.createDownloadResumable(
            presignedUrl,
            fileUri,
            {},
            progressCallback,
          );
          downloadResumableRef.current = downloadResumable;

          result = await downloadResumable.downloadAsync();
        }

        setShowDownloadProgress(false);
        downloadResumableRef.current = null;

        if (result?.uri) {
          await new Promise((resolve) => {
            InteractionManager.runAfterInteractions(() => {
              resolve(null);
            });
          });

          if (Platform.OS === "ios") {
            await new Promise((resolve) => setTimeout(resolve, 500));
          }

          const shareOptions: SharingOptions =
            Platform.OS === "ios"
              ? {
                  UTI: "public.zip-archive",
                  mimeType: "application/zip",
                }
              : {
                  mimeType: "application/zip",
                  dialogTitle: t("progressReport.shareTitle"),
                };
          await requestShareSheet(result.uri, shareOptions);
        } else {
          Alert.alert(
            t("progressReport.downloadError"),
            t("progressReport.downloadErrorMessage"),
          );
        }
      } catch (error) {
        setShowDownloadProgress(false);
        downloadResumableRef.current = null;
        if (!(error instanceof Error) || !error.message.includes("cancel")) {
          Logger.error("Download error:", error);
          Alert.alert(
            t("progressReport.downloadError"),
            t("progressReport.downloadErrorMessage"),
          );
        }
      }
    },
    [requestShareSheet, t],
  );

  const dismissExportModal = useCallback(() => {
    setPendingExportAction(null);
    setShowExportModal(false);
  }, []);

  const closeExportModalWithAction = useCallback(
    (action: ExportModalAction): void => {
      actionHandledRef.current = false;
      setPendingExportAction(action);
      setShowExportModal(false);
    },
    [],
  );

  const runExportAction = useCallback(
    async (action: ExportModalAction): Promise<void> => {
      if (!action) {
        return;
      }
      if (actionHandledRef.current) {
        return;
      }
      actionHandledRef.current = true;
      const presignedUrl = exportedFile?.presigned_url;
      if (!presignedUrl) {
        setPendingExportAction(null);
        return;
      }
      if (action === "shareLink") {
        await shareExportLink(exportedFile.download_link || presignedUrl);
      } else if (action === "download") {
        await startDownload(presignedUrl);
      }
      setPendingExportAction(null);
    },
    [
      exportedFile.download_link,
      exportedFile?.presigned_url,
      shareExportLink,
      startDownload,
    ],
  );

  useEffect(() => {
    if (!showExportModal && pendingExportAction) {
      const timeoutId = setTimeout(() => {
        InteractionManager.runAfterInteractions(() => {
          void runExportAction(pendingExportAction);
        });
      }, 350);

      return () => clearTimeout(timeoutId);
    }
  }, [pendingExportAction, runExportAction, showExportModal]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      const previousState = lastAppStateRef.current;
      lastAppStateRef.current = nextState;

      if (nextState === "active" && pendingShareRef.current) {
        const request = pendingShareRef.current;
        pendingShareRef.current = null;
        void runShareSheet(request);
      }

      if (previousState !== "active" && nextState === "active") {
        if (showDownloadProgress && !downloadResumableRef.current) {
          setShowDownloadProgress(false);
        }
        if (
          showExportModal &&
          !pendingExportAction &&
          exportedFile.presigned_url
        ) {
          setShowExportModal(false);
          if (reopenTimeoutRef.current) {
            clearTimeout(reopenTimeoutRef.current);
          }
          reopenTimeoutRef.current = setTimeout(() => {
            setShowExportModal(true);
            reopenTimeoutRef.current = null;
          }, 50);
        }
      }
    });

    return () => {
      subscription.remove();
    };
  }, [
    exportedFile.presigned_url,
    pendingExportAction,
    runShareSheet,
    showDownloadProgress,
    showExportModal,
  ]);

  useEffect(() => {
    return () => {
      if (reopenTimeoutRef.current) {
        clearTimeout(reopenTimeoutRef.current);
        reopenTimeoutRef.current = null;
      }
      if (downloadResumableRef.current) {
        downloadResumableRef.current.pauseAsync();
        downloadResumableRef.current = null;
      }
    };
  }, []);

  if (!showExportModal && !showDownloadProgress && !exportedFile.isPending) {
    return null;
  }

  return (
    <>
      {exportedFile.isPending && (
        <Animated.View
          entering={SlideInDown.duration(300).springify().damping(18)}
          exiting={FadeOut.duration(200)}
          style={{
            position: "absolute",
            bottom: Platform.OS === "ios" ? 0 : insets.bottom,
            left: 0,
            right: 0,
            zIndex: 50,
            elevation: 20,
            backgroundColor: "white",
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            borderWidth: 1,
            borderBottomWidth: 0,
            borderColor: "#C9C9C9",
            paddingHorizontal: 24,
            paddingVertical: 20,
          }}
        >
          <HStack className="items-start gap-4">
            <LoadingIndicator hideOverlay size={25} />
            <VStack className="flex-1 gap-3 mb-2">
              <VStack className="gap-1">
                <Text size="lg" className="color-typography-800 font-semibold">
                  {t("progressReport.generatingExport")}
                </Text>
                <Text size="sm" className="color-typography-600">
                  {t("progressReport.compilingData")}
                </Text>
              </VStack>
            </VStack>
          </HStack>
        </Animated.View>
      )}

      {showExportModal && (
        <View className="absolute inset-0 z-[1000]" style={{ elevation: 20 }}>
          <Pressable
            className="absolute inset-0 bg-typography-0/50"
            onPress={dismissExportModal}
          />
          <View className="flex-1 justify-center items-center px-10">
            <View className="w-full max-w-[360px] bg-background-white rounded-[20px] h-[395px] p-6">
              <TouchableOpacity
                onPress={dismissExportModal}
                className="absolute right-[30px] top-[30px] z-10"
              >
                <Ionicons name="close" size={18} color={"#8E8E8E"} />
              </TouchableOpacity>

              <VStack className="items-center gap-3">
                <Text
                  size="lg"
                  className="color-typography-900 font-bold text-left mt-2 w-full"
                >
                  {t("progressReport.reportReady")}
                </Text>
                <Text
                  size="sm"
                  className="color-typography-500 text-left leading-5 w-full"
                >
                  {t("progressReport.reportReadyDescription")}
                </Text>

                <Box className="my-6 mb-12 items-center justify-center">
                  <Image
                    source={require("@/assets/images/export-shadow.png")}
                    className="w-[114px] h-[100px] absolute bottom-[-45px] left-[17px]"
                    contentFit="contain"
                  />
                  <Image
                    source={require("@/assets/images/export.png")}
                    className="w-[160px] h-[100px]"
                    contentFit="contain"
                  />
                </Box>

                <VStack className="w-full gap-3">
                  <Button
                    className="bg-white border border-gray-300 rounded-xl active:opacity-75"
                    onPress={() => closeExportModalWithAction("shareLink")}
                  >
                    <HStack className="items-center gap-2">
                      <Share2
                        size={20}
                        color={tailwindColors.typography[800]}
                      />
                      <ButtonText className="color-typography-800 font-semibold">
                        {t("progressReport.shareLink")}
                      </ButtonText>
                    </HStack>
                  </Button>

                  <Button
                    className="bg-info-500 rounded-xl"
                    onPress={() => {
                      const presignedUrl = exportedFile?.presigned_url;
                      if (!presignedUrl) {
                        return;
                      }

                      const triggerDownload = () =>
                        closeExportModalWithAction("download");
                      const triggerShareLink = () =>
                        closeExportModalWithAction("shareLink");

                      const checkSizeAndDownload = async () => {
                        try {
                          const response = await fetch(presignedUrl, {
                            method: "HEAD",
                          });
                          const contentLength =
                            response.headers.get("Content-Length");
                          const fileSizeBytes = contentLength
                            ? parseInt(contentLength, 10)
                            : 0;
                          const fileSizeMB = fileSizeBytes / (1024 * 1024);
                          const sizeThresholdMb = 200;

                          if (fileSizeMB > sizeThresholdMb) {
                            const displaySize =
                              fileSizeMB >= 1024
                                ? `${(fileSizeMB / 1024).toFixed(1)}gb`
                                : `${Math.round(fileSizeMB)}mb`;

                            Alert.alert(
                              t("progressReport.confirmDownloadTitle"),
                              t("progressReport.confirmDownloadMessage", {
                                size: displaySize,
                              }),
                              [
                                {
                                  text: t("progressReport.download"),
                                  style: "default",
                                  onPress: triggerDownload,
                                },
                                {
                                  text: t("progressReport.shareLinkInstead"),
                                  style: "default",
                                  onPress: triggerShareLink,
                                },
                              ],
                            );
                          } else {
                            triggerDownload();
                          }
                        } catch (error) {
                          Logger.error("Error getting file size:", error);
                          triggerDownload();
                        }
                      };

                      checkSizeAndDownload();
                    }}
                  >
                    <HStack className="items-center gap-2">
                      <Download size={20} color="white" />
                      <ButtonText className="color-white font-semibold rounded-xl">
                        {t("progressReport.download")}
                      </ButtonText>
                    </HStack>
                  </Button>
                </VStack>
              </VStack>
            </View>
          </View>
        </View>
      )}

      {showDownloadProgress && (
        <View className="absolute inset-0 z-[1000]" style={{ elevation: 20 }}>
          <Pressable className="absolute inset-0 bg-typography-0/40" />
          <View className="flex-1 justify-center items-center px-[50px]">
            <Box className="w-full max-w-[270px] bg-background-0/95 rounded-[14px] pt-5 px-4 overflow-hidden">
              <VStack className="items-center gap-3 pb-4">
                <Text className="text-[17px] font-semibold text-black text-center">
                  {t("progressReport.downloadingReport")}
                </Text>
                <Box className="w-full h-1 bg-[#E5E5EA] rounded-[2px] overflow-hidden">
                  <Box
                    style={{
                      width: `${Math.round(downloadProgress * 100)}%`,
                      height: "100%",
                    }}
                    className="bg-[#007AFF] rounded-[2px]"
                  />
                </Box>
              </VStack>
              <Box className="h-px bg-[rgba(60,60,67,0.36)] mx-[-16px]" />
              <TouchableOpacity
                onPress={() => {
                  if (downloadResumableRef.current) {
                    downloadResumableRef.current.pauseAsync();
                    downloadResumableRef.current = null;
                  }
                  setShowDownloadProgress(false);
                }}
                className="py-[11px] mx-[-16px]"
              >
                <Text className="text-[17px] font-semibold text-[#007AFF] text-center">
                  {t("progressReport.cancel")}
                </Text>
              </TouchableOpacity>
            </Box>
          </View>
        </View>
      )}
    </>
  );
};

export default ExportReadyModal;
