import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import type { FileType } from "@sendbird/uikit-react-native";
import { useConnection, useSendbirdChat } from "@sendbird/uikit-react-native";
import { useGroupChannelList } from "@sendbird/uikit-tools";
import { useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { useLocalSearchParams, usePathname, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useAuth0 } from "react-native-auth0";
import {
  useRecoilState,
  useRecoilValue,
  useResetRecoilState,
  useSetRecoilState,
} from "recoil";

import { acceptInviteLinkToken } from "@/api/Invitations";
import Logger from "@/api/Logger";
import { updateUser } from "@/api/user";
import { createUserPushToken } from "@/api/user_push_token";
import AccountSetup from "@/components/AccountSetup";
import WelcomeBackLoading from "@/components/WelcomeBackLoading";
import { useToast } from "@/components/ToastProvider";
import { tailwindColors } from "@/constants/Colors";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import useGetProjects from "@/hooks/react-query/useGetProjects";
import { GET_USERS } from "@/hooks/react-query/useGetUsers";
import { useUserStatusCheck } from "@/hooks/useUserStatusCheck";
import { useTotalUnreadMessageCount } from "@/local_packages/uikit-chat-hooks/src/common/useTotalUnreadMessageCount";
import { accountCreationProgressState } from "@/recoil/accountCreationProgressState";
import { authState } from "@/recoil/authAtom";
import { pendingProjectAddedModalState } from "@/recoil/pendingProjectAddedModalState";
import { projectState } from "@/recoil/projectState";
import { clearOnboardUser, getOnboardUser } from "@/utils/onboardUserStorage";
import {
  clearPendingProjectInviteToken,
  getPendingProjectInviteToken,
} from "@/utils/projectInviteTokenStorage";

import type { AcknowledgeInvitationResponse } from "@/api/Invitations";
import type { Project } from "@/api/projects";

const requestNotificationPermissions = async () => {
  const { status: firstTryStatus } = await Notifications.getPermissionsAsync();

  if (firstTryStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();

    if (status !== "granted") {
      return {
        success: false,
      };
    }
  }

  if (Platform.OS === "android") {
    Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: tailwindColors.error[400],
    });
  }

  return { success: true };
};

const EMPTY_PROJECTS: Project[] = [];

const findProjectByInviteToken = (
  projects: Project[],
  token: string,
): Project | null => {
  return (
    projects.find(
      (project) =>
        String(project.invitation_id ?? "") === token ||
        String(project.id) === token ||
        String(project.jiraProjectId) === token,
    ) ?? null
  );
};

const findProjectFromAcknowledgeResponse = (
  projects: Project[],
  response: AcknowledgeInvitationResponse | undefined,
): Project | null => {
  const responseProjectId =
    response?.project?.project_id ??
    response?.project?.jira_project_id ??
    response?.project?.id ??
    response?.project_id ??
    response?.jira_project_id;

  if (responseProjectId == null) {
    return null;
  }

  return (
    projects.find(
      (project) =>
        String(project.jiraProjectId) === String(responseProjectId) ||
        String(project.id) === String(responseProjectId),
    ) ?? null
  );
};

interface NavigateToProjectTabsOptions {
  showProjectAddedModal?: boolean;
}

const ProjectsScreen = () => {
  const { t } = useTranslation("common");
  const { t: tProject } = useTranslation("project");
  const router = useRouter();
  const { show: showToast } = useToast();
  const params = useLocalSearchParams<{ source?: string }>();
  const source = params.source; // "login" | "register" | undefined
  const [, setProject] = useRecoilState(projectState);
  const { connect } = useConnection();
  const { sdk, setCurrentUser } = useSendbirdChat();
  const queryClient = useQueryClient();
  const { isLoading: isLoadingAuth0User, clearCredentials } = useAuth0();
  const { groupChannels, initialized } = useGroupChannelList(sdk);
  const {
    data,
    isLoading: isProjectLoading,
    refetch: refetchProjects,
  } = useGetProjects();
  const projects = data?.projects ?? EMPTY_PROJECTS;
  const [auth, setAuth] = useRecoilState(authState);
  const resetAuth = useResetRecoilState(authState);
  const setPendingProjectAddedModal = useSetRecoilState(
    pendingProjectAddedModalState,
  );
  const { data: user, isLoading: isLoadingUser } = useGetCurrentUser();
  const isLoading = isLoadingAuth0User || isLoadingUser;
  const path = usePathname();
  const unreadCounts = useTotalUnreadMessageCount(sdk);
  const [userStatus, setUserStatus] = useState("completed");
  const [pendingInviteToken, setPendingInviteToken] = useState<string | null>(
    getPendingProjectInviteToken(),
  );
  const [isProcessingInviteToken, setIsProcessingInviteToken] = useState(false);
  const acceptingInviteTokenRef = useRef<string | null>(null);
  const processedInviteTokensRef = useRef<Set<string>>(new Set());
  const hasNavigatedRef = useRef(false);
  const inviteModalEventIdRef = useRef(0);

  const navigateToProjectTabs = useCallback(
    (
      projectToNavigate: Project | null,
      options?: NavigateToProjectTabsOptions,
    ) => {
      hasNavigatedRef.current = true;
      if (projectToNavigate) {
        const shouldShowProjectAddedModal = options?.showProjectAddedModal;
        if (shouldShowProjectAddedModal) {
          inviteModalEventIdRef.current += 1;
          setPendingProjectAddedModal({
            projectId: String(projectToNavigate.id),
            eventId: String(inviteModalEventIdRef.current),
          });
        } else {
          setPendingProjectAddedModal(null);
        }
        setProject(projectToNavigate);
        router.replace({
          pathname: "/project/[id]/(tabs)",
          params: {
            id: projectToNavigate.id,
          },
        });
        return;
      }

      setPendingProjectAddedModal(null);
      setProject(null);
      router.replace({
        pathname: "/project/[id]/(tabs)",
        params: { id: -1 },
      });
    },
    [router, setPendingProjectAddedModal, setProject],
  );

  const clearInviteToken = useCallback(() => {
    acceptingInviteTokenRef.current = null;
    setIsProcessingInviteToken(false);
    clearPendingProjectInviteToken();
    setPendingInviteToken(null);
  }, []);

  // Read progress from shared Recoil state (updated by WebSocketProvider)
  const rawProgress = useRecoilValue(accountCreationProgressState);

  // Map percentage to user-friendly UI messages from i18n
  const getUIMessage = (percentage: number): string => {
    if (percentage >= 100) return t("accountSetup.progress.almostDone");
    if (percentage >= 90) return t("accountSetup.progress.finishingUp");
    if (percentage >= 70) return t("accountSetup.progress.addingChats");
    if (percentage >= 40) return t("accountSetup.progress.creatingProject");
    return t("accountSetup.progress.settingAccount");
  };

  // Transform raw progress for UI display
  const progress = {
    ...rawProgress,
    message:
      source === "register"
        ? getUIMessage(rawProgress.percentage) // Custom messages for register flow
        : rawProgress.message, // Use backend message for other cases
  };

  // User status checking hook
  const { startChecking, stopChecking } = useUserStatusCheck({
    maxApiCalls: 10,
    intervalMs: 15000,
    onStatusCompleted: () => {
      setUserStatus("completed");
      stopChecking();
      // Invalidate currentUser query to trigger refetch with updated status
      // This will re-run the useEffect below and call setupSBConnection
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    },
    onMaxCallsReached: () => {
      stopChecking();
    },
    onError: (error) => {
      Logger.error("Error checking user status:", error);
    },
  });

  useEffect(() => {
    Notifications.setBadgeCountAsync(Number(unreadCounts));
  }, [unreadCounts]);

  useEffect(() => {
    const checkUser = async () => {
      if (!isLoading && user) {
        setAuth({
          ...auth,
          user,
        });
      }

      if (!isLoading && !user && source !== "register") {
        await clearCredentials();
        resetAuth();
        router.replace("/(auth)/login");
      }
    };
    checkUser();
  }, [isLoading, source]);

  // Navigation logic:
  // - User returning (no invite token): Navigate immediately with cached projects
  // - User with invite token: Wait for Sendbird to be ready, then process token
  useEffect(() => {
    // Only block navigation if we've already navigated AND there's no pending invite token
    if (hasNavigatedRef.current && !pendingInviteToken) return;
    if (isLoading || !user || path !== "/project") return;
    if (userStatus !== "completed") return;
    if (isProjectLoading) return;

    const isSendbirdReady = initialized && sdk.currentUser && groupChannels;
    const needsWelcomeTour = user?.configurations?.showTourGuide === true;

    const redirectToProject = async () => {
      // CASE 1: No pending invite token
      if (!pendingInviteToken) {
        // New users with welcome tour: Wait for Sendbird ready AND projects loaded
        // This ensures sample project is synced before navigation
        if (needsWelcomeTour && (!isSendbirdReady || projects.length === 0)) {
          return; // Wait for Sendbird and projects to be ready
        }

        const preselectProject = projects[0] ?? null;
        navigateToProjectTabs(preselectProject);
        return;
      }

      if (!isSendbirdReady) {
        return;
      }

      const token = pendingInviteToken.trim();

      if (!token) {
        clearInviteToken();
        const preselectProject = projects[0] ?? null;
        navigateToProjectTabs(preselectProject);
        return;
      }

      if (processedInviteTokensRef.current.has(token)) {
        clearInviteToken();
        const preselectProject = projects[0] ?? null;
        navigateToProjectTabs(preselectProject);
        return;
      }

      const { data: newProjects } = await refetchProjects();
      const latestProjects = newProjects?.projects || projects;

      const matchedProject = findProjectByInviteToken(latestProjects, token);

      if (matchedProject) {
        processedInviteTokensRef.current.add(token);
        clearInviteToken();

        if (matchedProject.acknowledge === true) {
          showToast(
            tProject("projectAdded.alreadyMemberToast", {
              defaultValue: "Already a project member",
            }),
          );
          navigateToProjectTabs(matchedProject);
          return;
        }

        navigateToProjectTabs(matchedProject, {
          showProjectAddedModal: true,
        });
        return;
      }

      if (
        isProcessingInviteToken ||
        acceptingInviteTokenRef.current === token ||
        acceptingInviteTokenRef.current !== null
      ) {
        return;
      }

      acceptingInviteTokenRef.current = token;
      setIsProcessingInviteToken(true);

      try {
        const existingProjectIds = new Set(
          latestProjects.map((project) => project.id),
        );

        const response = await acceptInviteLinkToken(token);
        const isAlreadyMemberResponse = response?.status === "already_member";
        await queryClient.invalidateQueries({
          queryKey: ["projects"],
        });

        const { data: refreshedProjectData } = await refetchProjects();
        const refreshedProjects = refreshedProjectData?.projects || [];

        const projectFromResponse = findProjectFromAcknowledgeResponse(
          refreshedProjects,
          response,
        );
        const projectFromToken = findProjectByInviteToken(
          refreshedProjects,
          token,
        );
        const newlyAddedProject = refreshedProjects.find(
          (project) => !existingProjectIds.has(project.id),
        );

        const targetProject =
          projectFromResponse ??
          projectFromToken ??
          newlyAddedProject ??
          refreshedProjects[0] ??
          null;

        processedInviteTokensRef.current.add(token);
        clearInviteToken();
        if (targetProject) {
          const wasKnownMemberFromProjects = existingProjectIds.has(
            targetProject.id,
          );
          const hasBackendStatus = typeof response?.status === "string";
          const wasAlreadyMember = hasBackendStatus
            ? isAlreadyMemberResponse
            : wasKnownMemberFromProjects;

          await queryClient.invalidateQueries({
            queryKey: [GET_USERS, targetProject.jiraProjectId],
          });

          if (wasAlreadyMember) {
            showToast(
              tProject("projectAdded.alreadyMemberToast", {
                defaultValue: "Already a project member",
              }),
            );
            navigateToProjectTabs(targetProject);
            return;
          }

          navigateToProjectTabs(targetProject, {
            showProjectAddedModal: true,
          });
          return;
        }

        if (isAlreadyMemberResponse) {
          showToast(
            tProject("projectAdded.alreadyMemberToast", {
              defaultValue: "Already a project member",
            }),
          );
        }

        navigateToProjectTabs(targetProject);
        return;
      } catch (error) {
        showToast(
          tProject("inviteLink.joinFailedMessage", {
            defaultValue:
              "This invitation may be invalid or expired. Please ask for a new invite link.",
          }),
          4000,
          "error",
        );
        Logger.error("Failed to auto-acknowledge invite token", error);
        clearInviteToken();
        const fallbackProject = latestProjects[0] ?? projects[0] ?? null;
        navigateToProjectTabs(fallbackProject);
        return;
      } finally {
        if (acceptingInviteTokenRef.current === token) {
          acceptingInviteTokenRef.current = null;
        }
        setIsProcessingInviteToken(false);
      }
    };

    redirectToProject();
  }, [
    clearInviteToken,
    initialized,
    sdk.currentUser,
    groupChannels,
    user,
    isLoading,
    isProjectLoading,
    projects,
    userStatus,
    path,
    pendingInviteToken,
    isProcessingInviteToken,
    navigateToProjectTabs,
    setProject,
    queryClient,
    refetchProjects,
    showToast,
    tProject,
  ]);

  // Background refetch: Refetch projects when Sendbird is ready (for fresh data)
  useEffect(() => {
    if (initialized && sdk.currentUser && groupChannels) {
      refetchProjects();
    }
  }, [initialized, sdk.currentUser, groupChannels]);

  useEffect(() => {
    if (!user) {
      return () => {};
    }
    setUserStatus(user.account_status ?? "");
    if (user.account_status !== "completed") {
      startChecking();
    }

    const setupSBConnection = async () => {
      const sendbirdUserId =
        user?.user_uuid && user?.user_uuid.includes("sms|")
          ? user?.user_uuid
          : (user.sendbird_user_id ?? user.display_name);
      if (!sendbirdUserId) {
        Logger.error(
          "No valid Sendbird user ID or display name found for user",
          {
            user_uuid: user?.user_uuid,
            sendbird_user_id: user?.sendbird_user_id,
            display_name: user?.display_name,
          },
        );
        return;
      }

      // Get onboard user data from MMKV
      // Only get onboard user data if coming from register flow
      const onboardUser = source === "register" ? getOnboardUser() : null;
      const nickname = onboardUser?.displayName ?? user.display_name;

      // Connect to Sendbird
      await connect(sendbirdUserId, { nickname });

      // Upload profile picture to Sendbird if avatar is provided during onboarding
      const avatarToUpload = onboardUser?.avatar;

      if (avatarToUpload?.uri) {
        const file = {
          uri: avatarToUpload.uri,
          name: avatarToUpload.fileName || "avatar.jpg",
          size: avatarToUpload.fileSize || 0,
          type: avatarToUpload.mimeType || "image/jpeg",
        } as FileType;

        const sendbirdUser = await sdk.updateCurrentUserInfo({
          nickname,
          profileImage: file,
        });

        // Update Sendbird context to reflect the new user info
        setCurrentUser(sendbirdUser);

        // Save Sendbird profile URL to our backend
        if (sendbirdUser?.plainProfileUrl) {
          try {
            await updateUser({
              profile_url: sendbirdUser.plainProfileUrl,
            });
            // Invalidate React Query cache to refresh user data
            queryClient.invalidateQueries({ queryKey: ["currentUser"] });
          } catch (error) {
            Logger.error("Failed to save profile URL to backend:", error);
          }
        }

        // Clear onboard user data from MMKV after successful avatar upload
        clearOnboardUser();
      }
      if ((await requestNotificationPermissions()).success) {
        const token = (await Notifications.getDevicePushTokenAsync()).data;

        if (Platform.OS === "ios") {
          await sdk.registerAPNSPushTokenForCurrentUser(token);
        } else {
          sdk.registerFCMPushTokenForCurrentUser(token);
        }

        const projectId =
          Constants?.expoConfig?.extra?.eas?.projectId ??
          Constants?.easConfig?.projectId;
        const pushTokenString = (
          await Notifications.getExpoPushTokenAsync({
            projectId,
          })
        ).data;

        await createUserPushToken(pushTokenString);
      }
    };

    // Only setup Sendbird connection when account setup is complete
    // This prevents attempting to connect before the Sendbird user is created
    if (user.account_status === "completed") {
      setupSBConnection();
    }

    const subscription = Notifications.addPushTokenListener((token) => {
      if (Platform.OS === "ios") {
        sdk.registerAPNSPushTokenForCurrentUser(token.data);
      } else if (Platform.OS === "android") {
        sdk.registerFCMPushTokenForCurrentUser(token.data);
      }
    });

    return () => subscription.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, source]);

  // Show AccountSetup for pending status OR when coming from registration flow
  // Progress is automatically updated by WebSocketProvider via shared Recoil state
  if (userStatus === "pending" || source === "register") {
    return <AccountSetup progress={progress} />;
  }

  // Only show "Welcome Back" for login flow
  return (
    <>
      <WelcomeBackLoading
        userName={user?.display_name || user?.first_name || undefined}
      />
    </>
  );
};

export default ProjectsScreen;
