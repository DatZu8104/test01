import { KeyplanInput, ParamUpdateKeyPlan } from "@/api/keyplans";
import Logger from "@/api/Logger";
import LoadingIndicator from "@/components/LoadingIndicator";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import { useCreateKeyplan } from "@/hooks/react-query/useCreateKeyplan";
import { useDeleteKeyplan } from "@/hooks/react-query/useDeleteKeyplan";
import useGetKeyplan from "@/hooks/react-query/useGetKeyplan";
import { useUpdateKeyplan } from "@/hooks/react-query/useUpdateKeyplan";
import { keyplanUploadState } from "@/recoil/keyplanUploadState";
import { projectState } from "@/recoil/projectState";
import { Ionicons } from "@expo/vector-icons";
import { AxiosError } from "axios";
import classNames from "classnames";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { useFocusEffect } from "expo-router";
import { Upload } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Image, TouchableOpacity, View } from "react-native";
import { useRecoilValue, useSetRecoilState } from "recoil";
import RemoveIcon from "./RemoveIcon";

const KeyplanSection = () => {
  const { t } = useTranslation("project");
  const project = useRecoilValue(projectState);
  const isWaitingForWebSocket = useRecoilValue(keyplanUploadState);
  const setIsWaitingForWebSocket = useSetRecoilState(keyplanUploadState);
  const {
    data: keyplansData,
    isLoading: isLoadingKeyplans,
    isFetching,
    isError,
    refetch: refetchKeyplans,
  } = useGetKeyplan();

  // Store previous data to keep it when error occurs
  const [cachedKeyplansData, setCachedKeyplansData] = useState<
    { keyplans: any[] } | undefined
  >(undefined);

  useEffect(() => {
    // Only cache when we successfully fetch data (no error and not loading)
    if (keyplansData && !isError && !isLoadingKeyplans) {
      setCachedKeyplansData(keyplansData);
    }
  }, [keyplansData, isError, isLoadingKeyplans]);

  // Use cached data if current data has error or is undefined, otherwise use current data
  const displayKeyplansData =
    (isError || !keyplansData) && cachedKeyplansData
      ? cachedKeyplansData
      : keyplansData || cachedKeyplansData;

  const createKeyplanMutation = useCreateKeyplan();
  const deleteKeyplanMutation = useDeleteKeyplan();
  const updateKeyplanMutation = useUpdateKeyplan();
  const [isEditMode, setIsEditMode] = useState(false);

  const isUploading =
    createKeyplanMutation.isPending ||
    deleteKeyplanMutation.isPending ||
    updateKeyplanMutation.isPending ||
    isLoadingKeyplans ||
    isFetching ||
    isWaitingForWebSocket;

  const keyplans =
    displayKeyplansData?.keyplans?.filter(
      (kp) => kp.project_id === project?.jiraProjectId,
    ) || [];

  const pickDocument = async (multiple: boolean = false) => {
    return await DocumentPicker.getDocumentAsync({
      type: "application/pdf",
      multiple,
      copyToCacheDirectory: true,
    });
  };

  const validateFileSize = (size?: number, maxSizeMB: number = 50): boolean => {
    if (!size) return true;

    const maxSize = maxSizeMB * 1024 * 1024;

    if (size > maxSize) {
      Alert.alert(
        "File Too Large",
        `Please select a file smaller than ${maxSizeMB}MB.`,
      );
      return false;
    }

    return true;
  };

  useFocusEffect(
    useCallback(() => {
      refetchKeyplans();
    }, [refetchKeyplans]),
  );

  const handleAddKeyplan = async () => {
    if (!project?.jiraProjectId) {
      Alert.alert("Error", "Project not found");
      return;
    }

    try {
      const result = await pickDocument(false);

      if (result.canceled) {
        return;
      }

      const file = result.assets[0];
      if (!file || !validateFileSize(file.size)) {
        return;
      }

      const base64Content = await FileSystem.readAsStringAsync(file.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const fileExtension = file.name.split(".").pop() || "pdf";
      const uploadDate = new Date().toISOString();

      const keyplanInput: KeyplanInput = {
        content: base64Content,
        filename: file.name,
        filesize: (file.size || 0).toString(),
        filetype: fileExtension,
        uploadDate,
        project: project.jiraProjectId,
        metadata: {
          filename: file.name,
          filesize: (file.size || 0).toString(),
          filetype: fileExtension,
          uploadDate,
        },
        resourceType: "keyplan" as const,
      };

      // Set waiting state before upload
      setIsWaitingForWebSocket(true);

      // Upload keyplan
      await createKeyplanMutation.mutateAsync(keyplanInput, {
        onSuccess: () => {
          setIsWaitingForWebSocket(false);
          Alert.alert(
            t("details.uploadSuccess"),
            t("details.uploadKeyplanSuccessMessage"),
            [
              {
                text: t("details.ok", { defaultValue: "OK" }),
                style: "cancel",
              },
            ],
          );
        },
        onError: (error) => {
          // Reset waiting state on error
          setIsWaitingForWebSocket(false);

          const axiosError = error as AxiosError<{
            message: string;
          }>;
          if (axiosError.response?.data?.message) {
            Alert.alert(
              t("details.uploadFailed", {
                defaultValue: "Upload failed",
              }),
              axiosError.response.data.message,
              [
                {
                  text: t("details.ok", { defaultValue: "OK" }),
                  style: "cancel",
                },
              ],
            );
          }
        },
      });
    } catch (error) {
      Logger.log(error);
    }
  };

  const handleUploadKeyplanFromEditMode = (keyplanId: string) => {
    Alert.alert(
      t("details.uploadNewKeyplanTitle", {
        defaultValue: "Upload new key plan?",
      }),
      t("details.uploadNewKeyplanMessage", {
        defaultValue:
          "Ensure your new plan follows the dimensions as the existing file. Otherwise, pins may not appear in the correct location.",
      }),
      [
        {
          text: t("details.cancel", { defaultValue: "Cancel" }),
          style: "cancel",
        },
        {
          text: t("details.continue", { defaultValue: "Continue" }),
          onPress: async () => {
            try {
              const result = await pickDocument(false);

              if (result.canceled) {
                return;
              }

              const file = result.assets[0];

              if (!file || !validateFileSize(file.size)) {
                return;
              }

              const base64Content = await FileSystem.readAsStringAsync(
                file.uri,
                {
                  encoding: FileSystem.EncodingType.Base64,
                },
              );
              const fileExtension = file.name.split(".").pop() || "pdf";

              const keyplanInputs: ParamUpdateKeyPlan = {
                content: base64Content,
                filename: file.name,
                metadata: {
                  filename: file.name,
                  filesize: (file.size || 0).toString(),
                  filetype: fileExtension,
                  uploadDate: new Date().toISOString(),
                },
              };

              // Set waiting state before upload
              setIsWaitingForWebSocket(true);

              // Upload keyplan with new file
              updateKeyplanMutation.mutate(
                { keyplanId, param: keyplanInputs },
                {
                  onSuccess: () => {
                    setIsWaitingForWebSocket(false);
                    Alert.alert(
                      t("details.uploadSuccess"),
                      t("details.UpdateKeyplanSuccessMessage"),
                      [
                        {
                          text: t("details.ok", { defaultValue: "OK" }),
                          style: "cancel",
                        },
                      ],
                    );
                  },
                  onError: (error) => {
                    // Reset waiting state on error
                    setIsWaitingForWebSocket(false);

                    const axiosError = error as AxiosError<{
                      message: string;
                    }>;
                    if (axiosError.response?.data?.message) {
                      Alert.alert(
                        t("details.uploadFailed", {
                          defaultValue: "Upload failed",
                        }),
                        axiosError.response.data.message,
                        [
                          {
                            text: t("details.ok", { defaultValue: "OK" }),
                            style: "cancel",
                          },
                        ],
                      );
                    }
                  },
                },
              );
            } catch (error) {
              Logger.log(error);
            }
          },
        },
      ],
    );
  };

  const handleDeleteKeyplan = (keyplanId: string) => {
    Alert.alert(
      t("details.deleteKeyplanTitle", {
        defaultValue: "Delete key plan?",
      }),
      t("details.deleteKeyplanMessage", {
        defaultValue:
          "All pins will be removed along with the plan. This action cannot be undone.",
      }),
      [
        {
          text: t("details.cancel", { defaultValue: "Cancel" }),
          style: "cancel",
        },
        {
          text: t("details.delete", { defaultValue: "Delete" }),
          style: "destructive",
          onPress: () => {
            deleteKeyplanMutation.mutate(keyplanId, {
              onSuccess: () => {
                refetchKeyplans();
              },
            });
          },
        },
      ],
    );
  };

  return (
    <VStack className="w-full mb-4">
      {/* Header - Outside border */}
      <HStack className="items-center justify-between mb-3">
        <Text className="text-base font-medium color-typography-900">
          {keyplans.length}{" "}
          {t("details.keyPlans", { defaultValue: "key plans" })}
        </Text>
        <TouchableOpacity onPress={() => setIsEditMode(!isEditMode)}>
          <Text
            className={classNames("text-base", {
              "text-info-500": isEditMode,
              "text-typography-500": !isEditMode,
            })}
          >
            {isEditMode
              ? t("details.done", { defaultValue: "done" })
              : t("details.edit")}
          </Text>
        </TouchableOpacity>
      </HStack>

      <View style={{ position: "relative" }}>
        <Box className="w-full bg-white border border-gray-200 rounded-xl p-3">
          {/* Add New Plan Button */}
          <TouchableOpacity
            onPress={handleAddKeyplan}
            disabled={isUploading}
            className="bg-white p-3 flex-row items-center rounded-xl"
          >
            <Box className="w-10 h-10 bg-blue-100 rounded-lg items-center justify-center mr-6">
              <Upload size={20} color={tailwindColors.info[500]} />
            </Box>
            <Text className="text-md font-medium color-typography-700">
              {t("details.addNewPlan", { defaultValue: "Add new plan" })}
            </Text>
          </TouchableOpacity>

          {/* Divider */}
          {keyplans.length > 0 && <Box className="h-px bg-gray-200" />}

          {/* Keyplans List */}
          {keyplans.length > 0 && (
            <VStack className="gap-0">
              {keyplans.map((keyplan, index) => (
                <VStack key={keyplan.id} className="gap-0">
                  <TouchableOpacity
                    className="flex-row items-center p-3"
                    disabled={isUploading}
                  >
                    {/* Thumbnail */}
                    {keyplan.thumbnail ? (
                      <Image
                        source={{ uri: keyplan.thumbnail }}
                        style={{
                          width: 50,
                          height: 50,
                          borderRadius: 8,
                        }}
                        resizeMode="cover"
                      />
                    ) : (
                      <Box className="w-[50px] h-[50px] bg-gray-200 rounded-lg items-center justify-center">
                        <Ionicons
                          name="document-outline"
                          size={24}
                          color={tailwindColors.typography[400]}
                        />
                      </Box>
                    )}

                    {/* Filename */}
                    <Text
                      className="ml-3 flex-1 text-md color-typography-900"
                      numberOfLines={1}
                    >
                      {keyplan.miscellaneous.filename}
                    </Text>

                    {/* Edit Mode Icons */}
                    {isEditMode && (
                      <HStack className="items-center gap-4 ml-2">
                        {/* Upload Icon */}
                        <TouchableOpacity
                          onPress={() =>
                            handleUploadKeyplanFromEditMode(keyplan.id)
                          }
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          <Upload
                            size={20}
                            color={tailwindColors.typography[700]}
                          />
                        </TouchableOpacity>

                        {/* Delete Icon */}
                        <TouchableOpacity
                          onPress={() => handleDeleteKeyplan(keyplan.id)}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          <RemoveIcon />
                        </TouchableOpacity>
                      </HStack>
                    )}
                  </TouchableOpacity>
                  {/* Separator line - không hiển thị cho item cuối cùng */}
                  {index < keyplans.length - 1 && (
                    <Box className="h-px bg-gray-200" />
                  )}
                </VStack>
              ))}
            </VStack>
          )}

          {/* Empty State */}
          {keyplans.length === 0 && !isLoadingKeyplans && (
            <Text className="text-center text-sm color-typography-500 py-4">
              {t("details.noKeyPlans", {
                defaultValue: "No key plans yet",
              })}
            </Text>
          )}
        </Box>

        {/* Loading Overlay */}
        {isUploading && (
          <LoadingIndicator
            overlay
            overlayBackgroundColor="rgba(255, 255, 255, 0.8)"
          />
        )}
      </View>
    </VStack>
  );
};

export default KeyplanSection;
