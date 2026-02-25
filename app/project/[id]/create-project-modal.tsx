import Logger from "@/api/Logger";
import { fetchStreetViewImage } from "@/api/googleStreetView";
import { createProject, GetProjectsResult, Project } from "@/api/projects";
import { getPhotoByObjectKey, uploadProjectThumbnail } from "@/api/s3";
import SafeAreaViewWrapper from "@/components/SafeAreaViewWrapper";
import { CloseIcon, Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { projectState } from "@/recoil/projectState";
import {
  requestCameraPermission,
  requestMediaLibraryPermission,
} from "@/utils/imagePicker";
import { QueryObserverResult, useMutation } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { ImagePickerAsset } from "expo-image-picker";
import { useRouter } from "expo-router";
import { Camera, ImageIcon } from "lucide-react-native";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Dimensions, Modal, Pressable, View } from "react-native";
import { useRecoilState } from "recoil";
import CreateProjectFlowNavigation from "./components/CreateProjectFlowNavigation";
import CreateProjectStepForm from "./components/CreateProjectStepForm";
import ProjectCreationLoading from "./components/ProjectCreationLoading";
import {
  CreateProjectFlowState,
  CreateProjectStage,
} from "./types/create-project-flow";

const window = Dimensions.get("window");
interface CreateProjectModalProps {
  onClose: () => void;
  refetchProjects: () => Promise<QueryObserverResult<GetProjectsResult, Error>>;
}
const CreateProjectModal = ({
  onClose,
  refetchProjects,
}: CreateProjectModalProps) => {
  const router = useRouter();
  const [, setProject] = useRecoilState(projectState);
  const [flowState, setFlowState] = useState<CreateProjectFlowState>({
    currentStage: CreateProjectStage.PROJECT_TITLE,
    formData: {
      projectTitle: "",
      projectAddress: "",
      projectCode: "",
    },
    isLoading: false,
    errors: {},
  });
  const { t } = useTranslation("project");

  const [isActionSheetOpen, setIsActionSheetOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<
    ImagePickerAsset | undefined
  >(undefined);
  const [streetViewImage, setStreetViewImage] = useState<
    ImagePickerAsset | undefined
  >(undefined);
  const [isLoadingStreetView, setIsLoadingStreetView] = useState(false);
  const [hasStreetViewError, setHasStreetViewError] = useState(false);

  const updateFlowState = (updates: Partial<CreateProjectFlowState>) => {
    setFlowState((prev) => ({ ...prev, ...updates }));
  };

  // Validate image size (max 5MB)
  const validateImageSize = (image: ImagePickerAsset): boolean => {
    const maxSizeInBytes = 5 * 1024 * 1024; // 5MB in bytes
    const imageSize = image.fileSize || 0;

    if (imageSize > maxSizeInBytes) {
      Alert.alert(
        t("createProject.validation.imageSizeError.title"),
        t("createProject.validation.imageSizeError.message"),
        [{ text: t("createProject.validation.imageSizeError.ok") }],
      );
      return false;
    }
    return true;
  };

  const resetFlow = () => {
    setFlowState({
      currentStage: CreateProjectStage.PROJECT_TITLE,
      formData: {
        projectTitle: "",
        projectAddress: "",
        projectCode: "",
      },
      isLoading: false,
      errors: {},
    });
    setStreetViewImage(undefined);
    setHasStreetViewError(false);
    setSelectedImage(undefined);
    setIsLoadingStreetView(false);
  };
  const handleCancel = () => {
    onClose();
    resetFlow();
  };
  const handleBack = () => {
    switch (flowState.currentStage) {
      case CreateProjectStage.PROJECT_ADDRESS:
        updateFlowState({
          currentStage: CreateProjectStage.PROJECT_TITLE,
        });
        break;
      case CreateProjectStage.PROJECT_CODE:
        updateFlowState({
          currentStage: CreateProjectStage.PROJECT_ADDRESS,
        });
        break;
      case CreateProjectStage.PROJECT_IMAGE:
        updateFlowState({
          currentStage: CreateProjectStage.PROJECT_CODE,
        });
        break;
    }
  };
  const handleContinue = () => {
    switch (flowState.currentStage) {
      case CreateProjectStage.PROJECT_TITLE:
        updateFlowState({
          currentStage: CreateProjectStage.PROJECT_ADDRESS,
        });
        break;
      case CreateProjectStage.PROJECT_ADDRESS:
        updateFlowState({
          currentStage: CreateProjectStage.PROJECT_CODE,
        });
        break;
      case CreateProjectStage.PROJECT_CODE:
        updateFlowState({
          currentStage: CreateProjectStage.PROJECT_IMAGE,
        });
        break;
    }
  };

  // Upload thumbnail mutation with retry
  const uploadThumbnailMutation = useMutation({
    mutationFn: async ({
      content,
      fileName,
      project,
    }: {
      content: string;
      fileName: string;
      project: string;
    }) => {
      return await uploadProjectThumbnail({ content, fileName, project });
    },
    onError: (error) => {
      Logger.error("Failed to upload thumbnail after all retries", error);
    },
  });

  const getPhotoMutation = useMutation({
    mutationFn: getPhotoByObjectKey,
    retry: 3,
    retryDelay: 5000,
    onError: (error) => {
      Logger.error("create-project-modal:getPhotoMutation: ", error);
    },
  });

  const createProjectMutation = useMutation({
    mutationFn: createProject,
    onSuccess: async (data) => {
      const info = data.project_info;
      const newProject: Project = {
        id: info.id.toString(),
        name: info.name,
        thumbnailUrl: info.thumbnail_url || "",
        sendbirdChannelIds: [],
        address: info.address,
        jiraProjectId: data.jira_project_id.toString(),
        projectKey: info.project_key,
        createdBy: info.created_by,
      };
      try {
        await refetchProjects();
      } catch (error) {
        console.error("Failed to refresh project list after creation:", error);
      }
      onClose();
      setProject(newProject);
      router.push({
        pathname: "/project/[id]/(tabs)",
        params: {
          id: newProject.id,
          isJustCreated: "true",
          newProjectId: newProject.id,
        },
      });
    },
    onError: (error) => {
      console.error("Failed to create project:", error);
    },
  });

  const getFileExtension = (uri: string) => {
    const match = /\.(\w+)$/.exec(uri);
    return match ? match[1] : "jpg";
  };

  const handleSubmit = async () => {
    try {
      updateFlowState({
        currentStage: CreateProjectStage.PROJECT_CREATE,
      });

      const projectKey = flowState.formData.projectCode.trim().toUpperCase();

      let photoId: string | undefined;

      // Use streetViewImage if available, otherwise use selectedImage from manual upload
      const imageToUpload = streetViewImage || selectedImage;

      if (imageToUpload?.base64) {
        const extension = getFileExtension(imageToUpload.uri);
        const fileName = `project-thumbnail-${Date.now()}.${extension}`;

        const uploadResult = await uploadThumbnailMutation.mutateAsync({
          content: imageToUpload.base64,
          fileName,
          project: projectKey,
        });

        // Get photo info by object key (React Query handles retry automatically)
        const photoResult = await getPhotoMutation.mutateAsync(
          uploadResult.object_key,
        );

        photoId = photoResult.id;
      }

      const body = {
        name: flowState.formData.projectTitle,
        project_key: projectKey,
        address: flowState.formData.projectAddress,
        ...(photoId && { photo_id: photoId }),
      };

      await createProjectMutation.mutateAsync(body);
    } catch (error) {
      console.error("Failed to create project with thumbnail:", error);
      updateFlowState({
        currentStage: CreateProjectStage.PROJECT_IMAGE,
      });
    }
  };

  const validateProjectCode = (value: string): string | undefined => {
    if (value.length === 0) return undefined;
    if (!/^[a-zA-Z0-9]*$/.test(value)) {
      return t("createProject.validation.projectCodeError");
    }
    return undefined;
  };

  const handleFormDataChange = (
    key: keyof CreateProjectFlowState["formData"],
    value: string,
  ) => {
    let errors = { ...flowState.errors };

    // Validate project code
    if (key === "projectCode") {
      const error = validateProjectCode(value);
      errors.projectCode = error;
    }

    updateFlowState({
      formData: {
        ...flowState.formData,
        [key]: value,
      },
      errors,
    });
  };

  const handleTakePhoto = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) return;

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1], // Square aspect ratio
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      const image = result.assets[0];
      if (validateImageSize(image)) {
        setSelectedImage(image);
        setIsActionSheetOpen(false);
      }
    }
  };

  const handleChoosePhoto = async () => {
    const hasPermission = await requestMediaLibraryPermission();
    if (!hasPermission) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1], // Square aspect ratio
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      const image = result.assets[0];
      if (validateImageSize(image)) {
        setSelectedImage(image);
        setIsActionSheetOpen(false);
      }
    }
  };

  const handleStreetViewPress = async () => {
    const address = flowState.formData.projectAddress;

    if (!address || address.trim().length === 0) {
      setHasStreetViewError(true);
      return;
    }

    setIsLoadingStreetView(true);
    setHasStreetViewError(false);

    try {
      const streetViewResult = await fetchStreetViewImage({
        address,
        size: "600x600",
        pitch: 10,
        fov: 110,
      });

      const fetchedStreetViewImage: ImagePickerAsset = {
        uri: streetViewResult.imageUri,
        width: 600,
        height: 600,
        assetId: null,
        fileName: `streetview-${Date.now()}.jpg`,
        fileSize: streetViewResult.base64.length,
        type: "image",
        base64: streetViewResult.base64,
      };

      setStreetViewImage(fetchedStreetViewImage);
      setHasStreetViewError(false);
    } catch (error) {
      Logger.error("Failed to fetch Street View image", error);
      setHasStreetViewError(true);
    } finally {
      setIsLoadingStreetView(false);
    }
  };

  const handleDeleteStreetViewImage = () => {
    setStreetViewImage(undefined);
    setHasStreetViewError(false);
  };

  // Render current stage
  const renderCurrentStage = () => {
    switch (flowState.currentStage) {
      case CreateProjectStage.PROJECT_TITLE:
        return (
          <CreateProjectStepForm
            flowState={flowState}
            onContinue={handleContinue}
            onChangeText={(text) => handleFormDataChange("projectTitle", text)}
            value={flowState.formData.projectTitle}
          />
        );
      case CreateProjectStage.PROJECT_ADDRESS:
        return (
          <CreateProjectStepForm
            flowState={flowState}
            onContinue={handleContinue}
            onChangeText={(text) =>
              handleFormDataChange("projectAddress", text)
            }
            value={flowState.formData.projectAddress}
          />
        );
      case CreateProjectStage.PROJECT_CODE:
        return (
          <CreateProjectStepForm
            flowState={flowState}
            onContinue={handleContinue}
            onChangeText={(text) => handleFormDataChange("projectCode", text)}
            value={flowState.formData.projectCode}
            error={flowState.errors.projectCode}
          />
        );
      case CreateProjectStage.PROJECT_IMAGE:
        return (
          <CreateProjectStepForm
            flowState={flowState}
            onContinue={handleSubmit}
            onImagePress={() => setIsActionSheetOpen(true)}
            selectedImage={selectedImage}
            value={selectedImage?.uri}
            onStreetViewPress={handleStreetViewPress}
            isLoadingStreetView={isLoadingStreetView}
            hasStreetViewError={hasStreetViewError}
            streetViewImage={streetViewImage}
            onDeleteStreetViewImage={handleDeleteStreetViewImage}
          />
        );
      case CreateProjectStage.PROJECT_CREATE:
        return (
          <ProjectCreationLoading
            title={t("createProject.loading.title")}
            description={t("createProject.loading.description")}
          />
        );
      default:
        return null;
    }
  };
  return (
    <>
      <Modal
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
              backgroundColor: "#F6F6F6",
              height: "92%",
              width: "100%",
              borderTopLeftRadius: 10,
              borderTopRightRadius: 10,
              overflow: "hidden",
              backdropFilter: "blur(10px)",
            }}
          >
            <CreateProjectFlowNavigation
              onCancel={handleCancel}
              currentStage={flowState.currentStage}
              onBack={handleBack}
              onContinue={handleContinue}
            />
            {renderCurrentStage()}
            {/* Image Selection Modal */}
            <Modal
              visible={isActionSheetOpen}
              transparent={true}
              animationType="fade"
              onRequestClose={() => setIsActionSheetOpen(false)}
            >
              <View className="flex-1 justify-center items-center bg-black/50">
                <View className="bg-white rounded-lg mx-4 w-80">
                  {/* Header with close button */}
                  <View className="flex-row justify-between items-center p-4 border-b border-gray-200">
                    <Text className="text-black text-xl font-semibold">
                      {t("createProject.actions.addImage")}
                    </Text>
                    <Pressable onPress={() => setIsActionSheetOpen(false)}>
                      <Icon as={CloseIcon} size="lg" className="text-black" />
                    </Pressable>
                  </View>

                  {/* Take Photo */}
                  <Pressable
                    className="flex-row items-center p-4 border-b border-gray-100"
                    onPress={handleTakePhoto}
                  >
                    <Icon
                      as={Camera}
                      size="lg"
                      className="text-[#525252] mr-3"
                    />
                    <Text className="text-[#525252] text-base">
                      {t("createProject.actions.takePhoto")}
                    </Text>
                  </Pressable>

                  {/* Choose Photo */}
                  <Pressable
                    className="flex-row items-center p-4"
                    onPress={handleChoosePhoto}
                  >
                    <Icon
                      as={ImageIcon}
                      size="lg"
                      className="text-[#525252] mr-3"
                    />
                    <Text className="text-[#525252] text-base">
                      {t("createProject.actions.choosePhoto")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </Modal>
          </SafeAreaViewWrapper>
        </View>
      </Modal>
    </>
  );
};

export default CreateProjectModal;
