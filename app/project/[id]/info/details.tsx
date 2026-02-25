import { getProjects } from "@/api/projects";
import Logger from "@/api/Logger";
import { useToast } from "@/components/ToastProvider";
import LoadingIndicator from "@/components/LoadingIndicator";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { useRemoveUserFromProject } from "@/hooks/react-query/useRemoveUserFromProject";
import { projectState } from "@/recoil/projectState";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { useRootNavigationState, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Image,
  ScrollView,
  StatusBar,
  TouchableOpacity,
} from "react-native";
import { useAuth0 } from "react-native-auth0";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilState, useRecoilValue } from "recoil";
import EditProjectModal from "./components/EditProjectModal";
import KeyplanSection from "./components/KeyplanSection";
import MembersSection from "./components/MembersSection";

const ProjectDetailsScreen = () => {
  const { t } = useTranslation("project");
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const insets = useSafeAreaInsets();
  const project = useRecoilValue(projectState);
  const [, setProject] = useRecoilState(projectState);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const { user: auth0User } = useAuth0();
  const { data: currentUser } = useGetCurrentUser();
  const isProjectCreator = Boolean(
    project?.createdBy &&
      currentUser &&
      project.createdBy === currentUser.user_uuid,
  );
  const removeUserMutation = useRemoveUserFromProject();
  const queryClient = useQueryClient();
  const { show: showToast } = useToast();
  const inviteLink = project?.inviteUrl?.trim() || "https://on-site.io";

  useEffect(() => {
    if (!project && rootNavigationState?.key) {
      router.replace("/project");
    }
  }, [project, rootNavigationState?.key, router]);

  // Redirect if no project is selected
  if (!project) {
    return null;
  }

  const handleLeaveProject = () => {
    if (isProjectCreator) return;

    Alert.alert(
      t("details.leaveProjectConfirm", { defaultValue: "Leave project?" }),
      t("details.leaveProjectMessage"),
      [
        {
          text: t("details.cancel", { defaultValue: "Cancel" }),
          style: "cancel",
        },
        {
          text: t("details.leave", { defaultValue: "Leave" }),
          style: "destructive",
          onPress: () => {
            if (!project?.jiraProjectId || !currentUser?.user_uuid) {
              Alert.alert(
                t("details.error", { defaultValue: "Error" }),
                t("details.projectNotFound", {
                  defaultValue: "Project not found",
                }),
              );
              return;
            }
            removeUserMutation.mutate(
              {
                projectId: project.jiraProjectId,
                userId: currentUser?.user_uuid,
              },
              {
                onSuccess: async () => {
                  await queryClient.invalidateQueries({
                    queryKey: ["projects"],
                  });
                  const updatedProjectsData = await queryClient.fetchQuery({
                    queryKey: ["projects"],
                    queryFn: getProjects,
                    staleTime: 0,
                  });
                  const preselectProject = updatedProjectsData?.projects?.[0];

                  Alert.alert(
                    t("details.success", { defaultValue: "Success" }),
                    t("details.leaveProjectSuccess", {
                      defaultValue: "Project left successfully",
                    }),
                  );

                  if (preselectProject) {
                    setProject(preselectProject);
                    router.replace({
                      pathname: "/project/[id]/(tabs)",
                      params: {
                        id: preselectProject.id,
                      },
                    });
                  } else {
                    setProject(null);
                    router.replace({
                      pathname: "/project/[id]/(tabs)",
                      params: {
                        id: -1,
                      },
                    });
                  }
                },
                onError: () => {
                  Alert.alert(
                    t("details.error", { defaultValue: "Error" }),
                    t("details.leaveProjectError", {
                      defaultValue:
                        "Failed to leave project. Please try again.",
                    }),
                  );
                },
              },
            );
          },
        },
      ],
    );
  };

  const handleCopyInviteLink = async () => {
    try {
      await Clipboard.setStringAsync(inviteLink);
      showToast(
        t("inviteSheet.linkCopied", {
          defaultValue: "Invite link copied",
        }),
      );
    } catch (error) {
      Logger.error("Failed to copy invite link", error);
    }
  };

  return (
    <>
      <StatusBar barStyle="dark-content" />
      <Box className="flex-1">
        {/* Header */}
        <HStack
          className="items-center justify-between px-4 border-b border-typography-300"
          style={{ paddingTop: insets.top + 12, paddingBottom: 12 }}
        >
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons
              name="chevron-back-outline"
              size={24}
              color={tailwindColors.typography[900]}
            />
          </TouchableOpacity>
          <Heading size="lg" className="color-typography-900">
            {t("details.title")}
          </Heading>
          <TouchableOpacity onPress={() => setIsEditModalVisible(true)}>
            <Text className="color-typography-900 text-[18px]">
              {t("details.edit")}
            </Text>
          </TouchableOpacity>
        </HStack>

        {/* Content */}
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
          showsVerticalScrollIndicator={false}
        >
          <VStack className="px-4 pt-6 items-center">
            {/* Project Image */}
            {project?.thumbnailUrl && (
              <Box className="w-full mb-6 items-center justify-center">
                <Image
                  source={{ uri: project.thumbnailUrl }}
                  style={{
                    width: 220,
                    aspectRatio: 1,
                    borderRadius: 16,
                  }}
                  resizeMode="cover"
                />
              </Box>
            )}

            {/* Project Name */}
            <Heading
              size="2xl"
              className="color-typography-900 mb-1 font-semibold text-center"
            >
              {project?.name}
            </Heading>

            {/* Project Address */}
            <Text size="lg" className="color-typography-600 text-center mb-8">
              {project?.address}
            </Text>

            <Box className="w-full mb-6">
              <Text className="text-typography-900 text-base font-semibold mb-2">
                {t("details.inviteLinkTitle", { defaultValue: "Invite Link" })}
              </Text>
              <Box className="rounded-2xl bg-white px-4 py-3 border border-secondary-300">
                <HStack className="items-center gap-3">
                  <Box className="w-12 h-12 rounded-xl overflow-hidden bg-secondary-300 items-center justify-center">
                    {project?.thumbnailUrl ? (
                      <Image
                        source={{ uri: project.thumbnailUrl }}
                        style={{ width: "100%", height: "100%" }}
                        resizeMode="cover"
                      />
                    ) : (
                      <Ionicons
                        name="folder-outline"
                        size={18}
                        color={tailwindColors.info[500]}
                      />
                    )}
                  </Box>
                  <Box className="flex-1">
                    <Text className="text-typography-900 text-base font-semibold">
                      {project?.name}
                    </Text>
                    <Text
                      className="text-typography-500 mt-1"
                      size="sm"
                      numberOfLines={1}
                    >
                      {inviteLink}
                    </Text>
                  </Box>
                  <TouchableOpacity
                    className="p-2"
                    onPress={handleCopyInviteLink}
                  >
                    <Ionicons
                      name="copy-outline"
                      size={18}
                      color={tailwindColors.info[500]}
                    />
                  </TouchableOpacity>
                </HStack>
              </Box>
            </Box>

            <KeyplanSection />

            <MembersSection />

            {/* Leave Project Button */}
            <TouchableOpacity
              onPress={handleLeaveProject}
              disabled={isProjectCreator || removeUserMutation.isPending}
              className="w-fit px-5 h-10 border border-error-300 rounded-lg items-center justify-center mt-2"
              style={{
                opacity:
                  isProjectCreator || removeUserMutation.isPending ? 0.5 : 1,
              }}
            >
              <Text className="text-base font-medium color-error-500 leading-normal">
                {t("details.leaveProject", { defaultValue: "Leave project" })}
              </Text>
            </TouchableOpacity>
          </VStack>
        </ScrollView>
      </Box>

      {/* Edit Project Modal */}
      <EditProjectModal
        visible={isEditModalVisible}
        onClose={() => setIsEditModalVisible(false)}
        project={project}
      />

      {/* Loading overlay when leaving project */}
      {removeUserMutation.isPending && (
        <LoadingIndicator
          overlay
          overlayBackgroundColor="rgba(255, 255, 255, 0.8)"
        />
      )}
    </>
  );
};

export default ProjectDetailsScreen;
