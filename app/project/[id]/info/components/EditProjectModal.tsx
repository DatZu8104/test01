import { useEffect, useState } from "react";
import {
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { Camera, Image as ImageIcon, Link } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useRecoilState } from "recoil";

import Logger from "@/api/Logger";
import {
  getProjects,
  resetProjectInviteLink,
  updateProject,
} from "@/api/projects";
import { getPhotoByObjectKey, uploadProjectThumbnail } from "@/api/s3";
import LoadingIndicator from "@/components/LoadingIndicator";
import SafeAreaViewWrapper from "@/components/SafeAreaViewWrapper";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { CloseIcon, Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { projectState } from "@/recoil/projectState";
import {
  requestCameraPermission,
  requestMediaLibraryPermission,
} from "@/utils/imagePicker";

import type { Project } from "@/api/projects";
import type { ImagePickerAsset } from "expo-image-picker";

interface EditProjectModalProps {
  visible: boolean;
  onClose: () => void;
  project: Project | null;
}

const window = Dimensions.get("window");

const EditProjectModal = ({
  visible,
  onClose,
  project,
}: EditProjectModalProps) => {
  const { t } = useTranslation("project");
  const queryClient = useQueryClient();
  const [, setProjectState] = useRecoilState(projectState);
  const { data: currentUser } = useGetCurrentUser();
  const isProjectCreator = Boolean(
    project?.createdBy &&
      currentUser &&
      project.createdBy === currentUser.user_uuid,
  );

  const [projectTitle, setProjectTitle] = useState(project?.name || "");
  const [projectAddress, setProjectAddress] = useState(project?.address || "");
  const [selectedImage, setSelectedImage] = useState<ImagePickerAsset | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isImagePickerModalVisible, setIsImagePickerModalVisible] =
    useState(false);
  const [errors, setErrors] = useState<{
    projectTitle?: string;
    projectAddress?: string;
  }>({});

  const uploadThumbnailMutation = useMutation({
    mutationFn: async ({
      content,
      fileName,
      project,
    }: {
      content: string;
      fileName: string;
      project: string;
    }) => uploadProjectThumbnail({ content, fileName, project }),
    retry: 3,
    retryDelay: 5000,
    onError: (error) => {
      Logger.error("EditProjectModal:uploadThumbnailMutation: ", error);
      Alert.alert(
        t("details.error", { defaultValue: "Error" }),
        t("details.updateFailed", {
          defaultValue: "Failed to update project",
        }),
      );
    },
  });

  const getPhotoMutation = useMutation({
    mutationFn: getPhotoByObjectKey,
    retry: 3,
    retryDelay: 5000,
    onError: (error) => {
      Logger.error("EditProjectModal:getPhotoMutation: ", error);
      Alert.alert(
        t("details.error", { defaultValue: "Error" }),
        t("details.updateFailed", {
          defaultValue: "Failed to update project",
        }),
      );
    },
  });

  // Helper to parse sendbird channel IDs
  const parseSendbirdChannelIds = (channelIds: string | string[]) => {
    if (Array.isArray(channelIds)) {
      return channelIds;
    }
    try {
      return JSON.parse(channelIds);
    } catch (error) {
      Logger.error("parseSendbirdChannelIds error", error);
      return [];
    }
  };

  // Update project mutation
  const updateProjectMutation = useMutation({
    mutationFn: ({
      projectId,
      body,
    }: {
      projectId: string;
      body: { name?: string; address?: string; photo_id?: string };
    }) => updateProject(projectId, body),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });

      const projectData = data.project;
      const updatedProject: Project = {
        id: String(projectData.id),
        name: projectData.name,
        thumbnailUrl: projectData.thumbnail_url || "",
        sendbirdChannelIds: projectData.channel_ids
          ? parseSendbirdChannelIds(projectData.channel_ids)
          : project?.sendbirdChannelIds || [],
        address: projectData.address,
        jiraProjectId: String(projectData.jira_project_id),
        projectKey: projectData.project_key,
        createdBy: projectData.created_by || "",
        inviteUrl: project?.inviteUrl,
        invitation_id: project?.invitation_id,
        acknowledge: project?.acknowledge,
      };
      setProjectState(updatedProject);

      Alert.alert(
        t("details.success", { defaultValue: "Success" }),
        t("details.projectUpdated", {
          defaultValue: "Project updated successfully",
        }),
      );
      onClose();
    },
    onError: (error) => {
      Logger.error("EditProjectModal:updateProjectMutation: ", error);
      Alert.alert(
        t("details.error", { defaultValue: "Error" }),
        t("details.updateFailed", {
          defaultValue: "Failed to update project",
        }),
      );
    },
  });

  const resetInviteLinkMutation = useMutation({
    mutationFn: (projectId: string) => resetProjectInviteLink(projectId),
    onSuccess: async () => {
      try {
        await queryClient.invalidateQueries({ queryKey: ["projects"] });
        const updatedProjectsData = await queryClient.fetchQuery({
          queryKey: ["projects"],
          queryFn: getProjects,
          staleTime: 0,
        });
        const updatedProject = updatedProjectsData?.projects?.find(
          (item) => item.jiraProjectId === project?.jiraProjectId,
        );

        if (updatedProject) {
          setProjectState(updatedProject);
        }

        Alert.alert(
          t("details.success", { defaultValue: "Success" }),
          t("details.resetInviteLinkSuccess", {
            defaultValue: "Invite link reset successfully",
          }),
        );
      } catch (error) {
        Logger.error("EditProjectModal:resetInviteLink fetch failure: ", error);
        Alert.alert(
          t("details.error", { defaultValue: "Error" }),
          t("details.resetInviteLinkFailed", {
            defaultValue: "Failed to refresh invite link",
          }),
        );
      }
    },
    onError: (error) => {
      Logger.error("EditProjectModal:resetInviteLinkMutation: ", error);
      Alert.alert(
        t("details.error", { defaultValue: "Error" }),
        t("details.resetInviteLinkFailed", {
          defaultValue: "Failed to refresh invite link",
        }),
      );
    },
  });

  // Update form values when project changes or modal opens
  useEffect(() => {
    if (visible && project) {
      setProjectTitle(project.name || "");
      setProjectAddress(project.address || "");
      setSelectedImage(null);
      setErrors({});
    }
  }, [visible, project]);

  // Validate form
  const validateForm = () => {
    const newErrors: { projectTitle?: string; projectAddress?: string } = {};

    if (!projectTitle.trim()) {
      newErrors.projectTitle = t("details.projectTitleRequired", {
        defaultValue: "Project title is required",
      });
    }

    // Address is optional, so we don't validate it

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle project title change
  const handleProjectTitleChange = (text: string) => {
    setProjectTitle(text);
    // Validate real-time: if empty, show error; if has text, clear error
    if (text.trim().length === 0) {
      setErrors((prev) => ({
        ...prev,
        projectTitle: t("details.projectTitleRequired", {
          defaultValue: "Project title is required",
        }),
      }));
    } else {
      // Clear error when user enters valid text
      setErrors((prev) => ({ ...prev, projectTitle: undefined }));
    }
  };

  // Handle project address change
  const handleProjectAddressChange = (text: string) => {
    setProjectAddress(text);
    // Clear error when user starts typing
    if (errors.projectAddress) {
      setErrors((prev) => ({ ...prev, projectAddress: undefined }));
    }
  };

  // Validate image size (max 5MB)
  const validateImageSize = (image: ImagePickerAsset): boolean => {
    const maxSizeInBytes = 5 * 1024 * 1024; // 5MB in bytes
    const imageSize = image.fileSize;

    if (!imageSize) {
      Alert.alert(
        t("details.error", { defaultValue: "Error" }),
        t("details.imageSizeUnavailable", {
          defaultValue:
            "Unable to determine image size. Please try another image.",
        }),
      );
      return false;
    }

    if (imageSize > maxSizeInBytes) {
      Alert.alert(
        t("details.imageSizeError", { defaultValue: "Image Too Large" }),
        t("details.imageSizeErrorMessage", {
          defaultValue: "Please select an image smaller than 5MB.",
        }),
        [{ text: t("details.ok", { defaultValue: "OK" }) }],
      );
      return false;
    }
    return true;
  };

  const handleImagePicker = () => {
    setIsImagePickerModalVisible(true);
  };

  const handleTakePhoto = async () => {
    setIsImagePickerModalVisible(false);
    try {
      const hasPermission = await requestCameraPermission();
      if (!hasPermission) {
        Alert.alert(
          t("details.permissionRequired", {
            defaultValue: "Permission required",
          }),
          t("details.cameraPermissionMessage", {
            defaultValue: "Please grant camera permission to take photos",
          }),
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        const image = result.assets[0];
        if (validateImageSize(image)) {
          setSelectedImage(image);
        }
      }
    } catch (error) {
      Logger.log(error);
    }
  };

  const handleChoosePhoto = async () => {
    setIsImagePickerModalVisible(false);
    try {
      const hasPermission = await requestMediaLibraryPermission();
      if (!hasPermission) {
        Alert.alert(
          t("details.permissionRequired", {
            defaultValue: "Permission required",
          }),
          t("details.photoLibraryPermissionMessage", {
            defaultValue:
              "Please grant photo library permission to select images",
          }),
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        const image = result.assets[0];
        if (validateImageSize(image)) {
          setSelectedImage(image);
        }
      }
    } catch (error) {
      Logger.log(error);
    }
  };

  // Check if form is valid
  const isFormValid = projectTitle.trim().length > 0;

  // Get file extension helper
  const getFileExtension = (uri: string) => {
    const match = /\.(\w+)$/.exec(uri);
    return match ? match[1] : "jpg";
  };

  const handleDone = async () => {
    if (!project) {
      return;
    }

    // Validate form
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      let photoId: string | undefined;

      if (selectedImage?.base64) {
        const extension = getFileExtension(selectedImage.uri);
        const fileName = `project-thumbnail-${Date.now()}.${extension}`;

        const uploadResult = await uploadThumbnailMutation.mutateAsync({
          content: selectedImage.base64,
          fileName,
          project: project.projectKey,
        });

        Logger.log("Upload result:", uploadResult);
        if (!uploadResult?.object_key) {
          throw new Error("Upload failed: object_key not found in response");
        }

        const photoResult = await getPhotoMutation.mutateAsync(
          uploadResult.object_key,
        );

        if (!photoResult?.id) {
          throw new Error("Photo ID not found in response");
        }

        photoId = photoResult.id;
      }

      const updateBody: {
        name?: string;
        address?: string;
        photo_id?: string;
      } = {};

      if (projectTitle !== project.name) {
        updateBody.name = projectTitle;
      }
      if (projectAddress !== project.address) {
        updateBody.address = projectAddress;
      }
      if (photoId) {
        updateBody.photo_id = photoId;
      }

      if (Object.keys(updateBody).length > 0) {
        await updateProjectMutation.mutateAsync({
          projectId: project.jiraProjectId, // Use jiraProjectId instead of id
          body: updateBody,
        });
      } else {
        onClose();
      }
    } catch (error) {
      Logger.error("EditProjectModal:handleDone: ", error);
      Alert.alert(
        t("details.error", { defaultValue: "Error" }),
        t("details.updateFailed", {
          defaultValue: "Failed to update project",
        }),
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetInviteLink = () => {
    if (!project?.jiraProjectId || !isProjectCreator) {
      return;
    }

    Alert.alert(
      t("details.resetInviteLinkConfirmTitle", {
        defaultValue: "Confirm reset?",
      }),
      t("details.resetInviteLinkConfirmMessage", {
        defaultValue: "Your previous link will no longer be valid.",
      }),
      [
        {
          text: t("details.cancel", { defaultValue: "Cancel" }),
          style: "cancel",
        },
        {
          text: t("details.resetInviteLinkButton", {
            defaultValue: "Reset link",
          }),
          style: "destructive",
          onPress: () => {
            resetInviteLinkMutation.mutate(project.jiraProjectId);
          },
        },
      ],
    );
  };

  const displayImage = selectedImage?.uri || project?.thumbnailUrl;
  const isResetButtonDisabled =
    !isProjectCreator || isLoading || resetInviteLinkMutation.isPending;

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        onRequestClose={onClose}
        statusBarTranslucent={true}
        transparent={true}
      >
        <View
          className="flex-1 justify-end"
          style={{
            backgroundColor: "rgba(0, 0, 0, 0.3)",
            width: window.width,
            height: window.height,
          }}
        >
          <SafeAreaViewWrapper
            style={{
              backgroundColor: "white",
              height: "92%",
              width: "100%",
              borderTopLeftRadius: 10,
              borderTopRightRadius: 10,
              overflow: "hidden",
            }}
            useInsets
          >
            {/* Header */}
            <HStack className="items-center justify-between px-4 py-4 border-b border-gray-200">
              <TouchableOpacity onPress={onClose} disabled={isLoading}>
                <Text className="text-base color-info-500">
                  {t("details.cancel", { defaultValue: "Cancel" })}
                </Text>
              </TouchableOpacity>
              <Heading size="lg" className="color-typography-900 font-bold">
                {t("details.editProjectInfo", {
                  defaultValue: "Edit project info",
                })}
              </Heading>
              <TouchableOpacity
                onPress={handleDone}
                disabled={isLoading || !isFormValid}
              >
                <Text
                  className={`text-base font-medium ${
                    isFormValid ? "color-info-500" : "color-typography-300"
                  }`}
                >
                  {t("details.done", { defaultValue: "Done" })}
                </Text>
              </TouchableOpacity>
            </HStack>

            {/* Content */}

            <KeyboardAvoidingView
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              style={styles.keyboardView}
              keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 50}
            >
              <ScrollView
                className="flex-1"
                contentContainerStyle={{ paddingBottom: 20 }}
                showsVerticalScrollIndicator={false}
              >
                <VStack className="px-4 pt-6 items-center">
                  {/* Project Picture */}
                  <TouchableOpacity
                    onPress={handleImagePicker}
                    className="mb-6"
                    disabled={isLoading}
                  >
                    {displayImage ? (
                      <Image
                        source={{ uri: displayImage }}
                        style={styles.projectImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.placeholderImage}>
                        <Camera
                          size={32}
                          color={tailwindColors.typography[400]}
                        />
                      </View>
                    )}
                    <Text className="text-center text-sm color-typography-500 mt-2">
                      {t("details.editProjectPicture", {
                        defaultValue: "Edit project picture",
                      })}
                    </Text>
                  </TouchableOpacity>

                  {/* Project Title Input */}
                  <VStack className="w-full mb-4">
                    <Text className="text-sm color-typography-600 mb-2">
                      {t("details.projectTitle", {
                        defaultValue: "Project title",
                      })}
                    </Text>
                    <TextInput
                      className={`bg-white border rounded-xl px-4 py-3 text-base color-typography-900 h-12 ${
                        errors.projectTitle
                          ? "border-error-500"
                          : "border-gray-200"
                      }`}
                      value={projectTitle}
                      onChangeText={handleProjectTitleChange}
                      placeholder={t("details.projectTitlePlaceholder", {
                        defaultValue: "Enter project title",
                      })}
                      style={{ lineHeight: 16 }}
                      placeholderTextColor={tailwindColors.typography[400]}
                      editable={!isLoading}
                    />
                    {errors.projectTitle && (
                      <Text className="text-sm color-error-500 mt-1">
                        {errors.projectTitle}
                      </Text>
                    )}
                  </VStack>

                  {/* Address Input */}
                  <VStack className="w-full mb-6">
                    <Text className="text-sm color-typography-600 mb-2">
                      {t("details.address", { defaultValue: "Address" })}
                    </Text>
                    <TextInput
                      className={`bg-white border rounded-xl px-4 py-3 text-base color-typography-900 min-h-24 ${
                        errors.projectAddress
                          ? "border-error-500"
                          : "border-gray-200"
                      }`}
                      value={projectAddress}
                      onChangeText={handleProjectAddressChange}
                      placeholder={t("details.addressPlaceholder", {
                        defaultValue: "Enter address",
                      })}
                      placeholderTextColor={tailwindColors.typography[400]}
                      editable={!isLoading}
                      multiline
                      numberOfLines={3}
                      textAlignVertical="top"
                      style={{ lineHeight: 20 }}
                    />
                    {errors.projectAddress && (
                      <Text className="text-sm color-error-500 mt-1">
                        {errors.projectAddress}
                      </Text>
                    )}
                  </VStack>

                  <VStack className="w-full mb-6">
                    <Text className="text-sm color-typography-600 mb-2">
                      {t("details.invitations", {
                        defaultValue: "Invitations",
                      })}
                    </Text>
                    <TouchableOpacity
                      className={`w-full h-11 rounded-2xl border items-center justify-center ${
                        isResetButtonDisabled
                          ? "bg-gray-100 border-gray-300"
                          : "bg-error-50 border-error-300"
                      }`}
                      onPress={handleResetInviteLink}
                      disabled={isResetButtonDisabled}
                    >
                      <HStack className="items-center gap-2">
                        <Link
                          size={16}
                          color={
                            isResetButtonDisabled
                              ? tailwindColors.typography[400]
                              : tailwindColors.error[500]
                          }
                        />
                        <Text
                          className={`text-base font-semibold ${
                            isResetButtonDisabled
                              ? "color-typography-400"
                              : "color-error-500"
                          }`}
                        >
                          {t("details.resetInviteLinkButton", {
                            defaultValue: "Reset invite link",
                          })}
                        </Text>
                      </HStack>
                    </TouchableOpacity>
                  </VStack>
                </VStack>
              </ScrollView>
            </KeyboardAvoidingView>

            {/* Image Picker Modal */}
            <Modal
              visible={isImagePickerModalVisible}
              transparent={true}
              animationType="fade"
              onRequestClose={() => setIsImagePickerModalVisible(false)}
            >
              <View className="flex-1 justify-center items-center bg-black/50">
                <View className="bg-white rounded-lg mx-4 w-80">
                  {/* Header with close button */}
                  <View className="flex-row justify-between items-center p-4 border-b border-gray-200">
                    <Text className="text-black text-xl font-semibold">
                      {t("details.editProjectPicture", {
                        defaultValue: "Edit project picture",
                      })}
                    </Text>
                    <Pressable
                      onPress={() => setIsImagePickerModalVisible(false)}
                    >
                      <Icon as={CloseIcon} size="lg" className="text-black" />
                    </Pressable>
                  </View>

                  {/* Camera */}
                  <Pressable
                    className="flex-row items-center p-4 border-b border-gray-100"
                    onPress={handleTakePhoto}
                  >
                    <Icon
                      as={Camera}
                      size="lg"
                      className="text-typography-700 mr-3"
                    />
                    <Text className="text-typography-700 text-base">
                      {t("details.camera", { defaultValue: "Camera" })}
                    </Text>
                  </Pressable>

                  {/* Photo Library */}
                  <Pressable
                    className="flex-row items-center p-4"
                    onPress={handleChoosePhoto}
                  >
                    <Icon
                      as={ImageIcon}
                      size="lg"
                      className="text-typography-700 mr-3"
                    />
                    <Text className="text-typography-700 text-base">
                      {t("details.photoLibrary", {
                        defaultValue: "Photo Library",
                      })}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </Modal>

            {/* Loading Overlay */}
            {(isLoading || resetInviteLinkMutation.isPending) && (
              <LoadingIndicator
                overlay={true}
                mode="dark"
                size={60}
                overlayBackgroundColor="rgba(0, 0, 0, 0.5)"
                testID="edit-project-loading-indicator"
              />
            )}
          </SafeAreaViewWrapper>
        </View>
      </Modal>
    </>
  );
};

const styles = {
  projectImage: {
    width: 220,
    height: 220,
    borderRadius: 16,
  },
  placeholderImage: {
    width: 220,
    height: 220,
    borderRadius: 16,
    backgroundColor: tailwindColors.typography[100],
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  keyboardView: {
    flex: 1,
  },
};

export default EditProjectModal;
