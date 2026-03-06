import Logger from "@/api/Logger";
import type { GetProjectsResult, Project } from "@/api/projects";
import BottomSheet from "@/components/BottomSheet";
import { ChatPreview } from "@/components/ChannelPreview";
import Container from "@/components/Container";
import Input from "@/components/Input";
import InviteQrCard, { getProjectInitials } from "@/components/InviteQrCard";
import LoadingIndicator from "@/components/LoadingIndicator";
import NewChatModal from "@/components/NewChatModal";
import NoChatsEmptyState from "@/components/NoChatsEmptyState";
import ProjectAddedModal from "@/components/ProjectAddedModal";
import ProjectWelcomeContent from "@/components/ProjectWelcomeContent";
import SquareAvatar from "@/components/SquareAvatar";
import { useToast } from "@/components/ToastProvider";
import Tour from "@/components/Tour";
import WelcomeTour from "@/components/WelcomeTour";
import PlusProjectSVG from "@/components/svg/createProjectSvg/PlusProject";
import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Icon, SearchIcon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { UploadingKeyplan } from "@/components/uploading-keyplan";
import { tailwindColors } from "@/constants/Colors";
import { useTourRefs } from "@/context/TourRefsContext";
import { mmkv } from "@/factory/mmkv";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import {
  useAcknowledgeInvitation,
  useUpdateInvitationStatus,
} from "@/hooks/react-query/useGetInvitations";
import { usePrefetchGetJiraCustomField } from "@/hooks/react-query/useGetJiraCustomField";
import {
  GET_KEY_PLAN,
  usePrefetchGetKeyPlan,
} from "@/hooks/react-query/useGetKeyplan";
import useGetProjects from "@/hooks/react-query/useGetProjects";
import useGetProjectsPaginated from "@/hooks/react-query/useGetProjectsPaginated";
import { useGetUnreadCounts } from "@/hooks/react-query/useGetUnreadCounts";
import { usePrefetchUsers } from "@/hooks/react-query/useGetUsers";
import { useRemoveUserFromProject } from "@/hooks/react-query/useRemoveUserFromProject";
import useUpdateCurrentUser from "@/hooks/react-query/useUpdateCurrentUser";
import useHeightAnimation from "@/hooks/useHeightAnimation";
import { useSendbirdChannelEvents } from "@/hooks/useSendbirdChannelEvents";
import {
  GroupChannelListOrder,
  MyMemberStateFilter,
} from "@/local_packages/chat/groupChannel";
import { chatState } from "@/recoil/chatState";
import { languageState } from "@/recoil/languageAtom";
import { pendingProjectAddedModalState } from "@/recoil/pendingProjectAddedModalState";
import { projectInvitationState } from "@/recoil/projectInvitationState";
import { loadedProjectsState, projectState } from "@/recoil/projectState";
import { refreshState } from "@/recoil/refreshState";
import { searchState } from "@/recoil/searchState";
import { taskState } from "@/recoil/taskState";
import {
  generateInviteQrA4Image,
  getDataUriFromImageUri,
} from "@/utils/inviteQrA4Share";
import { isPremium, type Roles } from "@/utils/roles";
import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { GroupChannelHandler } from "@sendbird/chat/groupChannel";
import {
  createGroupChannelListFragment,
  useSendbirdChat,
} from "@sendbird/uikit-react-native";
import type { QueryObserverResult } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import classNames from "classnames";
import * as Clipboard from "expo-clipboard";
import { Image } from "expo-image";
import * as Notifications from "expo-notifications";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import {
  MessageCirclePlus,
  QrCode,
  Share as ShareIcon,
  UserRoundPlus,
} from "lucide-react-native";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  InteractionManager,
  Share as NativeShare,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useAuth0 } from "react-native-auth0";
import { FlatList } from "react-native-gesture-handler";
import QRCode from "react-native-qrcode-svg";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";
import CreateProjectModal from "../create-project-modal";
import ProjectInviteModal from "../project-invite-modal";

const GroupChannelListFragment = createGroupChannelListFragment({
  Header: () => null,
});
const INVITE_LINK_BASE_URL = "https://on-site.io";
const QR_CODE_EXPORT_SIZE = 1024;

interface QrCodeExportRef {
  toDataURL: (callback: (data: string) => void) => void;
}

const styles = StyleSheet.create({
  hiddenQrExport: {
    position: "absolute",
    left: -9999,
    top: -9999,
    opacity: 0,
  },
});

interface HeaderProps {
  unreadCounts: Record<string, number>;
  projects: Project[];
  refetchProjects: () => Promise<QueryObserverResult<GetProjectsResult, Error>>;
  projectSelectionRef?: React.RefObject<View>;
  newProjectRef?: React.RefObject<View>;
  onLoadMore?: () => void;
  hasMore?: boolean;
  isFetchingMore?: boolean;
}

const Header = ({
  unreadCounts,
  projects,
  refetchProjects,
  projectSelectionRef,
  newProjectRef,
  onLoadMore,
  hasMore,
  isFetchingMore,
}: HeaderProps) => {
  const { t } = useTranslation("project");
  const [project, setProject] = useRecoilState(projectState);
  const { animatedStyle, onLayout } = useHeightAnimation();
  const insets = useSafeAreaInsets();
  const [isCreateProjectModalOpen, setIsCreateProjectModalOpen] =
    useState(false);

  // Get Auth0 user to check premium access
  const { user: auth0User } = useAuth0();

  // Check if user has premium role
  const isPremiumUser = isPremium((auth0User?.role as Roles) ?? []);

  const handleEndReached = useCallback(() => {
    if (hasMore && !isFetchingMore && onLoadMore) {
      onLoadMore();
    }
  }, [hasMore, isFetchingMore, onLoadMore]);

  return (
    <Box className="flex-col flex">
      <Animated.View
        className="w-full"
        style={[{ overflow: "hidden" }, animatedStyle]}
        onLayout={onLayout}
      >
        <HStack
          className="pt-4 items-center justify-between"
          style={{ paddingTop: insets.top }}
        >
          <Heading size="2xl" className="text-typography-0">
            {t("title")}
          </Heading>
        </HStack>
        <HStack className="w-full flex-1">
          <Box className="flex flex-1">
            <FlatList
              className="bg-background-0"
              scrollEnabled
              horizontal
              data={projects}
              keyExtractor={(item) => item.id}
              showsHorizontalScrollIndicator={false}
              overScrollMode="always"
              style={{ flex: 1, overflow: "hidden" }}
              onEndReached={handleEndReached}
              onEndReachedThreshold={0.5}
              renderItem={({ item: _project, index }) => {
                const {
                  id: projectId,
                  jiraProjectId,
                  thumbnailUrl: projectAvatar,
                  projectKey,
                } = _project;

                const isProjectSelected =
                  jiraProjectId === project?.jiraProjectId;
                const badgeCount = unreadCounts[projectId] || 0;

                return (
                  <TouchableOpacity
                    className={classNames(
                      "mr-4 flex flex-col justify-center items-center",
                    )}
                    onPress={() => setProject(_project)}
                    ref={index === 0 ? projectSelectionRef : null}
                  >
                    <SquareAvatar
                      nameClassName={classNames(
                        isProjectSelected
                          ? "bg-info-500 color-white border-info-500 px-3 py-1 border rounded-full font-bold"
                          : "py-1",
                      )}
                      imageClassName={classNames(
                        isProjectSelected
                          ? "border-info-500 border-2"
                          : "opacity-65",
                      )}
                      uri={projectAvatar}
                      name={projectKey}
                      badgeCount={badgeCount}
                      size="md"
                    />
                  </TouchableOpacity>
                );
              }}
              ListFooterComponent={() => (
                <HStack className="items-center h-full">
                  {isFetchingMore && (
                    <Box className="justify-center items-center px-2">
                      <LoadingIndicator size={24} hideOverlay />
                    </Box>
                  )}
                  {isPremiumUser && (
                    <Box className="justify-center items-center">
                      <TouchableOpacity
                        onPress={() => {
                          setIsCreateProjectModalOpen(true);
                        }}
                        ref={newProjectRef}
                      >
                        <PlusProjectSVG />
                      </TouchableOpacity>
                    </Box>
                  )}
                </HStack>
              )}
            />
          </Box>
        </HStack>
      </Animated.View>
      {isCreateProjectModalOpen && (
        <CreateProjectModal
          onClose={() => setIsCreateProjectModalOpen(false)}
          refetchProjects={refetchProjects}
        />
      )}
    </Box>
  );
};

const ProjectsScreen = () => {
  const { t } = useTranslation("project");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isJustCreated, newProjectId } = useLocalSearchParams<{
    isJustCreated?: string;
    newProjectId?: string;
  }>();
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isInviteSheetOpen, setIsInviteSheetOpen] = useState(false);
  const [isInviteQrSheetOpen, setIsInviteQrSheetOpen] = useState(false);
  const [isGeneratingQrImage, setIsGeneratingQrImage] = useState(false);
  const [chat, setChat] = useRecoilState(chatState);
  const [task, setTask] = useRecoilState(taskState);
  const [projectInvitation, setProjectInvitation] = useRecoilState(
    projectInvitationState,
  );
  const [pendingProjectAddedModal, setPendingProjectAddedModal] =
    useRecoilState(pendingProjectAddedModalState);
  const { sdk } = useSendbirdChat();
  const [_project, setProject] = useRecoilState(projectState);
  const removeUserMutation = useRemoveUserFromProject();
  const [selectedProjectForModal, setSelectedProjectForModal] =
    useState<Project | null>(null);
  const handledInviteModalEventIdsRef = useRef<Set<string>>(new Set());
  const { show: showToast } = useToast();

  const { data: currentUser } = useGetCurrentUser();
  const currentUserId =
    currentUser?.sendbird_user_id || currentUser?.user_uuid || "";

  const [isScrolled, setIsScrolled] = useState(false);
  const {
    data: projectsPaginatedData,
    isLoading: projectsLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch: refetchProjectsPaginated,
  } = useGetProjectsPaginated();

  const { refetch: refetchProjects, data: projectsData } = useGetProjects();

  const [isScreenFocused, setIsScreenFocused] = useState(false);
  const isScreenFocusedRef = useRef(isScreenFocused);

  useEffect(() => {
    isScreenFocusedRef.current = isScreenFocused;
    if (!isScreenFocused) {
      return;
    }
    // Only show WelcomeTour when:
    // 1. Sendbird is connected (sdk.currentUser exists)
    // 2. Project has channels loaded (sendbirdChannelIds exists and has items)
    const isSendbirdReady = !!sdk.currentUser;
    const hasChannelsLoaded = (_project?.sendbirdChannelIds?.length ?? 0) > 0;
    const shouldShowTourGuide =
      currentUser?.configurations?.showTourGuide === true;

    if (shouldShowTourGuide && isSendbirdReady && hasChannelsLoaded) {
      setIsWelcomeTourVisible(true);
    }
  }, [
    currentUser?.configurations?.showTourGuide,
    isScreenFocused,
    sdk.currentUser,
    _project?.sendbirdChannelIds?.length,
  ]);

  const { data: unreadCounts = {}, refetch: refetchUnreadCounts } =
    useGetUnreadCounts(isScreenFocused);
  const updateInvitationStatusMutation = useUpdateInvitationStatus();
  const acknowledgeInvitationMutation = useAcknowledgeInvitation();
  const [refresh, setRefresh] = useRecoilState(refreshState);
  const { messageLanguage } = useRecoilValue(languageState);
  usePrefetchGetKeyPlan();
  usePrefetchUsers(_project?.jiraProjectId || "");
  usePrefetchGetJiraCustomField(_project?.jiraProjectId || "");

  const projects = useMemo(() => {
    if (!projectsPaginatedData?.pages) return [];
    const allProjects = projectsPaginatedData.pages.flatMap(
      (page) => page.projects,
    );
    const seen = new Set<string>();
    return allProjects.filter((project) => {
      if (seen.has(project.id)) return false;
      seen.add(project.id);
      return true;
    });
  }, [projectsPaginatedData?.pages]);

  const invitations = projectsData?.invitations || [];

  const handleLoadMoreProjects = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Combined refetch for both queries
  const handleRefetchProjects = useCallback(async () => {
    const [, refetchProjectsResult] = await Promise.all([
      refetchProjectsPaginated(),
      refetchProjects(),
    ]);
    return refetchProjectsResult;
  }, [refetchProjectsPaginated, refetchProjects]);

  // Sync loaded projects to Recoil for use in other screens
  const setLoadedProjects = useSetRecoilState(loadedProjectsState);
  useEffect(() => {
    if (projects.length > 0) {
      const currentPage = projectsPaginatedData?.pages?.length ?? 0;
      setLoadedProjects({
        projects,
        currentPage,
        hasMore: hasNextPage ?? false,
      });
    }
  }, [
    projects,
    hasNextPage,
    projectsPaginatedData?.pages?.length,
    setLoadedProjects,
  ]);
  const [displayUploadingKeyplan, setDisplayUploadingKeyplan] = useState(false);
  const [isTourVisible, setIsTourVisible] = useState(false);
  const [isWelcomeTourVisible, setIsWelcomeTourVisible] = useState(false);
  const { width: screenWidth } = useWindowDimensions();
  const qrCodeExportRef = useRef<QrCodeExportRef | null>(null);
  const createChatButtonRef = useRef<View>(null);
  const inviteButtonRef = useRef<View>(null);
  const projectInfoRef = useRef<View>(null);
  const projectSelectionRef = useRef<View>(null);
  const chatChannelRef = useRef<View>(null);
  const newProjectRef = useRef<View>(null);
  const { settingRef } = useTourRefs();

  // Get Auth0 user to check premium access
  const { user: auth0User } = useAuth0();

  // Check if user has premium role
  const isPremiumUser = isPremium((auth0User?.role as Roles) ?? []);

  const TOUR_COMPLETED_KEY = "project_tour_completed";
  const updateCurrentUserMutation = useUpdateCurrentUser();

  const handleUploadSuccess = () => {
    setDisplayUploadingKeyplan(false);
    router.setParams({ isJustCreated: undefined, newProjectId: undefined });

    if (project) {
      const jiraProjectId = project.jiraProjectId || _project?.jiraProjectId;

      if (jiraProjectId) {
        queryClient.invalidateQueries({
          queryKey: [GET_KEY_PLAN, jiraProjectId],
        });
      }
      const alreadyCompleted = mmkv.getBoolean(TOUR_COMPLETED_KEY) || false;
      if (!alreadyCompleted) {
        setIsTourVisible(true);
      }
    }
  };

  const currentProjectInvitation = invitations?.find(
    (invitation) =>
      invitation.project_id.toString() === _project?.jiraProjectId,
  );

  const project =
    projects.find((proj) => proj.jiraProjectId === _project?.jiraProjectId) ||
    projectsData?.projects.find(
      (proj) => proj.jiraProjectId === _project?.jiraProjectId,
    ) ||
    (projects.length > 0 ? projects[0] : undefined);

  // Sync _project with found project if they differ
  useEffect(() => {
    if (
      project &&
      (!_project || _project.jiraProjectId !== project.jiraProjectId)
    ) {
      setProject(project);
    }
  }, [project, _project, setProject]);

  const inviteLink = useMemo(() => {
    const backendInviteUrl = project?.inviteUrl?.trim();
    if (backendInviteUrl) {
      return backendInviteUrl;
    }

    return INVITE_LINK_BASE_URL;
  }, [project?.inviteUrl]);

  const handleShareInviteLink = useCallback(async () => {
    if (!inviteLink) {
      return;
    }

    setIsInviteSheetOpen(false);
    setIsInviteQrSheetOpen(false);

    try {
      await new Promise<void>((resolve) => {
        InteractionManager.runAfterInteractions(() => {
          setTimeout(resolve, 250);
        });
      });

      const shareTitle = t("inviteSheet.shareInviteLink");
      const shareSubtitle = t("inviteSheet.shareInviteSubtitle", {
        defaultValue: "Our team is using OnSite, come join us!",
      });
      await NativeShare.share(
        Platform.OS === "ios"
          ? { url: inviteLink, message: shareSubtitle }
          : { message: `${shareSubtitle}\n${inviteLink}`, title: shareTitle },
        Platform.select({
          ios: { subject: shareTitle },
          android: { dialogTitle: shareTitle },
        }),
      );
    } catch (error) {
      Logger.error("Failed to share invite link", error);
    }
  }, [inviteLink, t]);

  const handleShowQrCode = useCallback(() => {
    if (!inviteLink) {
      Alert.alert(t("inviteSheet.linkUnavailable"));
      return;
    }

    setIsInviteSheetOpen(false);
    setIsInviteQrSheetOpen(true);
  }, [inviteLink, t]);

  const handleInviteByName = useCallback(() => {
    setIsInviteSheetOpen(false);
    setIsInviteQrSheetOpen(false);
    setIsInviteModalOpen(true);
  }, []);

  const handleCopyInviteLink = useCallback(async () => {
    if (!inviteLink) {
      return;
    }

    await Clipboard.setStringAsync(inviteLink);
    showToast(
      t("inviteSheet.linkCopied", {
        defaultValue: "Invite link copied",
      }),
    );
  }, [inviteLink, showToast, t]);

  const qrCardCodeSize = useMemo(() => {
    return Math.min(screenWidth - 176, 186);
  }, [screenWidth]);

  const getQrCodeDataUri = useCallback(async (): Promise<string> => {
    if (!inviteLink) {
      throw new Error("Invite link unavailable");
    }

    await new Promise<void>((resolve) => {
      InteractionManager.runAfterInteractions(() => {
        setTimeout(resolve, 180);
      });
    });

    for (let attempt = 0; attempt < 10; attempt += 1) {
      if (qrCodeExportRef.current) break;
      await new Promise<void>((resolve) => setTimeout(resolve, 40));
    }

    const qrRef = qrCodeExportRef.current;
    if (!qrRef) {
      throw new Error("QR code export reference unavailable");
    }

    return new Promise<string>((resolve, reject) => {
      try {
        qrRef.toDataURL((base64: string) => {
          if (!base64) {
            reject(new Error("Failed to render QR code image"));
            return;
          }
          resolve(`data:image/png;base64,${base64}`);
        });
      } catch (error) {
        reject(error);
      }
    });
  }, [inviteLink]);

  const handleShareQrCode = useCallback(async () => {
    if (!inviteLink) {
      Alert.alert(t("inviteSheet.linkUnavailable"));
      return;
    }

    if (isGeneratingQrImage) {
      return;
    }

    setIsGeneratingQrImage(true);
    try {
      const qrCodeDataUri = await getQrCodeDataUri();
      const projectThumbnailDataUri = project?.thumbnailUrl
        ? await getDataUriFromImageUri(project.thumbnailUrl)
        : null;
      const projectName =
        project?.name ||
        t("inviteSheet.defaultProjectName", { defaultValue: "Project" });

      const a4ImageUri = await generateInviteQrA4Image({
        inviteLink,
        projectName,
        projectInitials: getProjectInitials(projectName),
        projectThumbnailDataUri,
        qrCodeDataUri,
        cardHelperText: t("inviteSheet.workWithUsOn", {
          defaultValue: "Work with us on",
        }),
        a4HelperText: t("inviteSheet.qrShareHelperText", {
          defaultValue:
            "Don't have OnSite yet? Download the app, then scan again to accept your invite!",
        }),
        brandText: t("inviteSheet.brandName", { defaultValue: "OnSite" }),
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(a4ImageUri, {
          mimeType: "image/png",
          UTI: "public.png",
          dialogTitle: t("inviteSheet.shareQrCode"),
        });
      } else {
        await NativeShare.share({
          url: a4ImageUri,
          title: t("inviteSheet.shareQrCode"),
          message: inviteLink,
        });
      }
    } catch (error) {
      Logger.error("Failed to share invite QR image", error);
      showToast(
        t("inviteSheet.shareQrFailed", {
          defaultValue: "Failed to share QR code. Please try again.",
        }),
      );
    } finally {
      setIsGeneratingQrImage(false);
    }
  }, [
    getQrCodeDataUri,
    inviteLink,
    isGeneratingQrImage,
    project?.name,
    project?.thumbnailUrl,
    showToast,
    t,
  ]);

  const setSearch = useSetRecoilState(searchState);

  // Show modal when project changes and it's acknowledged
  useEffect(() => {
    if (_project && _project.acknowledge === false && _project.invitation_id) {
      // Project is acknowledged, show modal
      setSelectedProjectForModal(_project);
    }
  }, [_project]);

  // Invite-link flow can request the same "project added" modal explicitly.
  useEffect(() => {
    if (!pendingProjectAddedModal || !project) {
      return;
    }

    const { projectId: pendingProjectId, eventId } = pendingProjectAddedModal;
    if (handledInviteModalEventIdsRef.current.has(eventId)) {
      setPendingProjectAddedModal(null);
      return;
    }

    if (String(project.id) !== String(pendingProjectId)) {
      return;
    }

    handledInviteModalEventIdsRef.current.add(eventId);
    setSelectedProjectForModal(project);
    setPendingProjectAddedModal(null);
  }, [pendingProjectAddedModal, project, setPendingProjectAddedModal]);

  useEffect(() => {
    if (
      isJustCreated === "true" &&
      newProjectId &&
      project &&
      project.id === newProjectId
    ) {
      setDisplayUploadingKeyplan(true);
    } else if (
      displayUploadingKeyplan &&
      project &&
      project.id !== newProjectId
    ) {
      // Hide UploadingKeyplan if user switches to a different project
      setDisplayUploadingKeyplan(false);
    }
  }, [isJustCreated, newProjectId, project, displayUploadingKeyplan]);

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      return () => {
        setIsScreenFocused(false);
      };
    }, []),
  );

  // Refetch when projects become available and screen is focused
  useEffect(() => {
    if (isScreenFocused && projects.length > 0 && !projectsLoading) {
      refetchUnreadCounts();
    }
  }, [isScreenFocused, projects.length, projectsLoading, refetchUnreadCounts]);

  useEffect(() => {
    if (!sdk || !project?.sendbirdChannelIds?.length) return;

    const handlerId = `unread-count-handler-${project.id}`;
    const channelHandler = new GroupChannelHandler({
      onChannelChanged: (_channel) => {
        if (isScreenFocusedRef.current) {
          queryClient.invalidateQueries({
            queryKey: ["unreadCounts"],
          });
        }
      },
    });

    sdk.groupChannel.addGroupChannelHandler(handlerId, channelHandler);

    return () => {
      sdk.groupChannel.removeGroupChannelHandler(handlerId);
    };
  }, [sdk, project?.sendbirdChannelIds?.length, queryClient]);

  useEffect(() => {
    if (!sdk) return;

    const handlerId = "new-channel-detector";
    const channelHandler = new GroupChannelHandler({
      onUserJoined: (channel, user) => {
        // Check if current user joined the channel
        // and the channel is not in the current project's channel list
        if (user.userId === sdk.currentUser?.userId) {
          const channelNotInProject = !project?.sendbirdChannelIds?.includes(
            channel.url,
          );
          if (channelNotInProject && isScreenFocusedRef.current) {
            void handleRefetchProjects();
          }
        }
      },
      // When user is invited to a channel (before accepting)
      onUserReceivedInvitation: (channel, _inviter, invitees) => {
        const isCurrentUserInvited = invitees.some(
          (invitee) => invitee.userId === sdk.currentUser?.userId,
        );
        if (isCurrentUserInvited && isScreenFocusedRef.current) {
          void handleRefetchProjects();
        }
      },
    });

    sdk.groupChannel.addGroupChannelHandler(handlerId, channelHandler);

    return () => {
      sdk.groupChannel.removeGroupChannelHandler(handlerId);
    };
  }, [sdk, project?.sendbirdChannelIds, handleRefetchProjects]);
  // Detect when a channel is deleted and refetch projects if it was in a project
  const handleChannelDeleted = useCallback(
    (channelUrl: string) => {
      // Check if this deleted channel was in any project's sendbirdChannelIds
      const channelExistsInProjects = projects.some((proj) =>
        proj.sendbirdChannelIds?.includes(channelUrl),
      );

      // If channel was in a project, refetch projects to get updated list
      if (channelExistsInProjects) {
        Logger.log(
          `Channel ${channelUrl} was deleted and was in project list, refetching projects`,
        );
        void handleRefetchProjects();
      }
    },
    [projects, handleRefetchProjects],
  );

  useSendbirdChannelEvents({
    handlerId: "project-list-channel-detector",
    onChannelDeleted: handleChannelDeleted,
    onlyCurrentUser: true,
    enabled: isScreenFocused && projects.length > 0,
  });

  useFocusEffect(
    useCallback(() => {
      if (refresh) {
        queryClient.invalidateQueries({
          queryKey: ["unreadCounts"],
        });
        refetchUnreadCounts();
        setRefresh(false);
      }
    }, [refresh, queryClient, refetchUnreadCounts]),
  );

  useEffect(() => {
    // Listener for notifications received when app is in foreground
    const receivedListener = Notifications.addNotificationReceivedListener(
      (notification) => {
        try {
          const data = notification.request.content.data || {};
          if (data?.project_id) {
            void handleRefetchProjects();
          }
        } catch (error) {
          Logger.error(
            "[Project Invitation] Error handling notification:",
            error,
          );
        }
      },
    );

    return () => {
      Notifications.removeNotificationSubscription(receivedListener);
    };
  }, [handleRefetchProjects]);

  // Check Sendbird ready before navigating via deep links
  const isSendbirdReady = !!sdk?.currentUser;

  useEffect(() => {
    if (chat.idFromNotiffication && isSendbirdReady) {
      router.navigate({
        pathname: "/channel/[id]",
        params: { id: chat.idFromNotiffication },
      });
      setChat({
        ...chat,
        idFromNotiffication: null,
      });
    }

    if (task.idFromNotification) {
      router.push({
        pathname: "/create-edit-todo",
        params: { taskId: task.idFromNotification },
      });
      setTask({
        ...task,
        idFromNotification: null,
      });
    }

    if (projectInvitation.projectIdFromNotification && projects.length > 0) {
      const projectId = projectInvitation.projectIdFromNotification;

      // First, try to find project in current cache (WebSocket may have already updated it)
      const targetProjectInCache = projects.find(
        (proj) => proj.jiraProjectId === projectId || proj.id === projectId,
      );

      if (targetProjectInCache) {
        // Project found in cache - navigate immediately
        setProject(targetProjectInCache);
        router.push({
          pathname: "/project/[id]/(tabs)",
          params: { id: targetProjectInCache.id },
        });
        setProjectInvitation({
          projectIdFromNotification: null,
        });
      } else {
        // Project not in cache - WebSocket may not have updated yet, refetch to get fresh data
        handleRefetchProjects()
          .then((response) => {
            const freshProjects = response.data?.projects || [];

            const targetProject = freshProjects.find(
              (proj) =>
                proj.jiraProjectId === projectId || proj.id === projectId,
            );

            if (targetProject) {
              setProject(targetProject);
              router.push({
                pathname: "/project/[id]/(tabs)",
                params: { id: targetProject.id },
              });
            }
          })
          .finally(() => {
            setProjectInvitation({
              projectIdFromNotification: null,
            });
          });
      }
    }
  }, [
    chat.idFromNotiffication,
    task.idFromNotification,
    projectInvitation.projectIdFromNotification,
    projects,
    handleRefetchProjects,
    isSendbirdReady,
  ]);

  const channelIds =
    (project?.sendbirdChannelIds?.length ?? 0) > 0
      ? (project?.sendbirdChannelIds ?? [])
      : ["undefined"];
  const autoInviteChannelIdSet = useMemo(
    () => new Set(project?.autoInviteChannelIds || []),
    [project?.autoInviteChannelIds],
  );

  // Check if channels exist - if not, display NoChatsEmptyState outside Container
  const hasChannels =
    project?.sendbirdChannelIds && project.sendbirdChannelIds.length > 0;

  const shouldShowProjectContent =
    !currentProjectInvitation && project && !displayUploadingKeyplan;

  return (
    <Box className="flex-1">
      <Box className="flex-1 bg-red-500">
        <ScrollView
          className="bg-background-white flex-1"
          onScroll={({
            nativeEvent: {
              contentOffset: { y: scrollY },
            },
          }) => {
            setIsScrolled(scrollY > 100);
          }}
          bounces={false}
          overScrollMode="always"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 0 }}
          stickyHeaderIndices={[1]}
          scrollToOverflowEnabled={false}
        >
          <Container className="bg-background-0 py-4">
            <Header
              unreadCounts={unreadCounts}
              projects={projects}
              refetchProjects={handleRefetchProjects}
              projectSelectionRef={projectSelectionRef}
              newProjectRef={newProjectRef}
              onLoadMore={handleLoadMoreProjects}
              hasMore={hasNextPage}
              isFetchingMore={isFetchingNextPage}
            />
          </Container>

          {currentProjectInvitation && !displayUploadingKeyplan && (
            <ProjectWelcomeContent
              projectName={currentProjectInvitation.name}
              onJoin={async () => {
                if (currentProjectInvitation) {
                  await updateInvitationStatusMutation.mutateAsync({
                    invitationId: currentProjectInvitation.id,
                    status: "accepted",
                  });

                  await handleRefetchProjects();

                  // Set the joined project as active
                  const joinedProject = projectsData?.projects.find(
                    (project) =>
                      project.jiraProjectId ===
                      currentProjectInvitation.project_id.toString(),
                  );

                  if (joinedProject) {
                    setProject(joinedProject);
                  }
                }
              }}
              onReject={() => {
                if (currentProjectInvitation) {
                  updateInvitationStatusMutation.mutate({
                    invitationId: currentProjectInvitation.id,
                    status: "declined",
                  });
                }
              }}
              isLoading={updateInvitationStatusMutation.isPending}
            />
          )}
          {/*
            IMPORTANT: Do NOT combine this Box with the Fragment below!

            This Box is Index 1 (sticky header) - It sticks to top when scrolling
            The Fragment below is Index 2 (scrollable content) - It scrolls normally

            If combined into one Fragment, stickyHeaderIndices={[1]} will stick
            the ENTIRE fragment (including search bar and chat list), preventing
            the FlatList from scrolling and showing all items.

            Keep these as separate children of ScrollView for proper sticky header behavior.
          */}
          {shouldShowProjectContent && (
            <Box>
              <TouchableOpacity onPress={() => router.push("./info")}>
                <Container
                  className={classNames("bg-background-white relative", {
                    "pt-10 border-b border-typography-300": isScrolled,
                  })}
                >
                  <HStack
                    className={classNames(
                      "my-4 items-center flex-1 flex flex-row justify-between",
                    )}
                  >
                    <Heading
                      isTruncated
                      className="flex-1 font-semibold text-primary-500 text-left pr-2"
                      size="2xl"
                      numberOfLines={1}
                    >
                      {project?.name}
                    </Heading>
                    <HStack
                      className="gap-1 items-center flex-shrink-0"
                      ref={projectInfoRef}
                    >
                      <Feather
                        name="info"
                        size={16}
                        color={tailwindColors.tertiary[0]}
                      />
                      <Text className="text-tertiary-0 font-medium" size="lg">
                        {t("info.title")}
                      </Text>
                    </HStack>
                  </HStack>
                </Container>
              </TouchableOpacity>
            </Box>
          )}
          {shouldShowProjectContent && (
            <>
              <Container
                as={HStack}
                className="justify-between items-start gap-2 h-[44px]"
              >
                <Animated.View
                  sharedTransitionTag="search_bar"
                  className="flex-1"
                >
                  <Input
                    className="mb-3 h-full text-lg bg-secondary-300 rounded-lg"
                    placeholder={t("search.projectPlaceholder")}
                    size="lg"
                    icon={SearchIcon}
                    fieldProps={{
                      onPress: () => {
                        setSearch({ value: "" });
                        router.push("/search");
                      },
                    }}
                  />
                </Animated.View>
                <View
                  ref={createChatButtonRef}
                  collapsable={false}
                  style={{ alignSelf: "flex-start" }}
                >
                  <TouchableOpacity
                    className="bg-secondary-300 rounded-lg justify-center items-center p-2 relative h-full px-3"
                    onPress={() =>
                      setChat({
                        ...chat,
                        isCreateModalOpen: true,
                      })
                    }
                  >
                    <Icon as={MessageCirclePlus} size="xl" />
                  </TouchableOpacity>
                </View>
              </Container>
              {hasChannels ? (
                <Container>
                  <Heading
                    size="md"
                    className="mt-4 text-semibold text-primary-500"
                  >
                    {t("info.chats")}
                  </Heading>
                  <View
                    ref={inviteButtonRef}
                    collapsable={false}
                    style={{ width: "100%" }}
                  >
                    <TouchableOpacity
                      className="bg-info-500 rounded-full justify-center items-center py-2 flex-row my-3"
                      onPress={() => {
                        setIsInviteSheetOpen(true);
                      }}
                    >
                      <Feather
                        name="user-plus"
                        size={20}
                        color="white"
                        style={{ marginRight: 8 }}
                      />
                      <Text className="text-white font-semibold text-base">
                        {t("invite.newUser")}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {refresh ? (
                    <Center className="flex-1">
                      <LoadingIndicator hideOverlay />
                    </Center>
                  ) : (
                    <GroupChannelListFragment
                      key={`${project?.id}-${channelIds?.length ?? 0}`}
                      onPressCreateChannel={() => {}}
                      flatListProps={{
                        scrollEnabled: false,
                        style: {
                          flexGrow: 0,
                        },
                      }}
                      channelListQueryParams={{
                        order: GroupChannelListOrder.LATEST_LAST_MESSAGE,
                        includeEmpty: true,
                        myMemberStateFilter: MyMemberStateFilter.JOINED,
                        channelUrlsFilter: channelIds,
                      }}
                      renderGroupChannelPreview={(props) => {
                        return (
                          <TouchableOpacity
                            onPress={props.onPress}
                            className="pt-2"
                            ref={
                              props.channel.url === channelIds[0]
                                ? chatChannelRef
                                : null
                            }
                          >
                            <ChatPreview
                              channel={props.channel}
                              userId={currentUserId}
                              messageLanguage={messageLanguage ?? "en"}
                              isPrivateGroup={
                                !autoInviteChannelIdSet.has(props.channel.url)
                              }
                            />
                          </TouchableOpacity>
                        );
                      }}
                      onPressChannel={(channel) => {
                        router.navigate({
                          pathname: "/channel/[id]",
                          params: { id: channel.url },
                        });
                      }}
                    />
                  )}
                </Container>
              ) : (
                <NoChatsEmptyState
                  onInviteNewUser={() => {
                    setIsInviteSheetOpen(true);
                  }}
                  onStartNewChat={() => {
                    setChat({
                      ...chat,
                      isCreateModalOpen: true,
                    });
                  }}
                  inviteButtonRef={inviteButtonRef}
                />
              )}
            </>
          )}
          {displayUploadingKeyplan && (
            <UploadingKeyplan
              projectName={project?.name || ""}
              projectImage={project?.thumbnailUrl || ""}
              projectId={project?.jiraProjectId || ""}
              projectKey={project?.projectKey || ""}
              onUploadSuccess={handleUploadSuccess}
              onSkip={handleUploadSuccess}
            />
          )}

          {isInviteModalOpen && (
            <ProjectInviteModal onClose={() => setIsInviteModalOpen(false)} />
          )}
        </ScrollView>
      </Box>
      {isInviteSheetOpen && (
        <BottomSheet
          enablePanDownToClose
          isBackdropVisible
          snapPoints={["52%"]}
          backgroundStyle={{ backgroundColor: tailwindColors.secondary[100] }}
          handleIndicatorStyle={{
            backgroundColor: tailwindColors.typography[300],
          }}
          onClose={() => setIsInviteSheetOpen(false)}
        >
          <Box className="flex-1 bg-secondary-100 px-4 pb-6 pt-1">
            <Text className="text-typography-900 text-2xl font-semibold mb-4">
              {t("inviteSheet.title")}
            </Text>

            <Box className="rounded-2xl bg-white px-4 py-4 mb-3">
              <HStack className="items-center gap-3">
                <Box className="w-12 h-12 rounded-xl overflow-hidden bg-secondary-300 items-center justify-center">
                  {project?.thumbnailUrl ? (
                    <Image
                      source={{ uri: project.thumbnailUrl }}
                      style={{ width: "100%", height: "100%" }}
                      contentFit="cover"
                    />
                  ) : (
                    <Feather
                      name="folder"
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
                    className="text-typography-500 mt-1 leading-5"
                    size="sm"
                  >
                    {inviteLink || t("inviteSheet.linkUnavailable")}
                  </Text>
                </Box>
                <TouchableOpacity
                  className="p-2"
                  onPress={handleCopyInviteLink}
                  disabled={!inviteLink}
                >
                  <Feather
                    name="copy"
                    size={18}
                    color={
                      inviteLink
                        ? tailwindColors.info[500]
                        : tailwindColors.typography[400]
                    }
                  />
                </TouchableOpacity>
              </HStack>
            </Box>

            <Box
              className="rounded-2xl bg-white mb-3 overflow-hidden border"
              style={{ borderColor: tailwindColors.secondary[300] }}
            >
              <TouchableOpacity
                className="px-4 py-4"
                onPress={handleShareInviteLink}
                disabled={!inviteLink}
              >
                <HStack className="items-center gap-3">
                  <Feather
                    name="link"
                    size={18}
                    color={
                      inviteLink
                        ? tailwindColors.info[500]
                        : tailwindColors.typography[400]
                    }
                  />
                  <Text
                    className={classNames("text-typography-900 text-base", {
                      "text-typography-400": !inviteLink,
                    })}
                  >
                    {t("inviteSheet.shareInviteLink")}
                  </Text>
                </HStack>
              </TouchableOpacity>
              <View
                className="h-[1px]"
                style={{ backgroundColor: tailwindColors.typography[300] }}
              />
              <TouchableOpacity
                className="px-4 py-4"
                onPress={handleShowQrCode}
              >
                <HStack className="items-center gap-3">
                  <QrCode size={18} color={tailwindColors.info[500]} />
                  <Text className="text-typography-900 text-base">
                    {t("inviteSheet.showQrCode")}
                  </Text>
                </HStack>
              </TouchableOpacity>
            </Box>

            <TouchableOpacity
              className="rounded-2xl bg-white px-4 py-4 border"
              style={{ borderColor: tailwindColors.secondary[300] }}
              onPress={handleInviteByName}
            >
              <HStack className="items-center gap-3">
                <UserRoundPlus size={18} color={tailwindColors.info[500]} />
                <Text className="text-typography-900 text-base">
                  {t("inviteSheet.inviteByName")}
                </Text>
              </HStack>
            </TouchableOpacity>
          </Box>
        </BottomSheet>
      )}
      {isInviteQrSheetOpen && (
        <BottomSheet
          enablePanDownToClose
          isBackdropVisible
          snapPoints={["88%"]}
          backgroundStyle={{ backgroundColor: tailwindColors.secondary[100] }}
          handleIndicatorStyle={{
            backgroundColor: tailwindColors.typography[300],
          }}
          onClose={() => setIsInviteQrSheetOpen(false)}
        >
          <Box className="flex-1 bg-secondary-100 px-4 pb-6 pt-2">
            <HStack className="items-center justify-between mb-5">
              <Text className="text-typography-900 text-2xl font-semibold">
                {t("inviteSheet.showQrCode")}
              </Text>
              <TouchableOpacity
                onPress={() => setIsInviteQrSheetOpen(false)}
                className="w-9 h-9 rounded-full items-center justify-center bg-background-100"
              >
                <Feather
                  name="x"
                  size={20}
                  color={tailwindColors.typography[900]}
                />
              </TouchableOpacity>
            </HStack>

            <ScrollView
              className="flex-1"
              contentContainerStyle={{ paddingBottom: 12 }}
              showsVerticalScrollIndicator={false}
            >
              {inviteLink ? (
                <InviteQrCard
                  inviteLink={inviteLink}
                  projectName={
                    project?.name ||
                    t("inviteSheet.defaultProjectName", {
                      defaultValue: "Project",
                    })
                  }
                  projectThumbnailUrl={project?.thumbnailUrl}
                  helperText={t("inviteSheet.workWithUsOn", {
                    defaultValue: "Work with us on",
                  })}
                  renderQrCode={() => (
                    <QRCode
                      value={inviteLink}
                      size={qrCardCodeSize}
                      ecl="H"
                      logo={require("@/assets/images/icon-ko.png")}
                      logoSize={Math.round(qrCardCodeSize * 0.3)}
                      logoBorderRadius={8}
                    />
                  )}
                />
              ) : (
                <Box
                  className="rounded-3xl bg-white px-4 py-6 items-center border"
                  style={{ borderColor: tailwindColors.secondary[300] }}
                >
                  <Text className="text-typography-500">
                    {t("inviteSheet.linkUnavailable")}
                  </Text>
                </Box>
              )}

              <Box className="mt-3 gap-3">
                <TouchableOpacity
                  className={classNames(
                    "rounded-2xl px-4 py-3 border flex-row items-center justify-center gap-2",
                    {
                      "bg-info-500 border-info-500": inviteLink,
                      "bg-typography-300 border-typography-300": !inviteLink,
                    },
                  )}
                  onPress={handleShareQrCode}
                  disabled={!inviteLink || isGeneratingQrImage}
                >
                  <ShareIcon
                    size={18}
                    color={tailwindColors.background.white}
                  />
                  <Text className="text-background-white text-base font-semibold">
                    {isGeneratingQrImage
                      ? t("inviteSheet.generatingQr", {
                          defaultValue: "Generating...",
                        })
                      : t("inviteSheet.shareQrCode")}
                  </Text>
                </TouchableOpacity>

                <Box
                  className="rounded-2xl bg-white overflow-hidden border"
                  style={{ borderColor: tailwindColors.secondary[300] }}
                >
                  <TouchableOpacity
                    className="px-4 py-4"
                    onPress={handleShareInviteLink}
                    disabled={!inviteLink}
                  >
                    <HStack className="items-center gap-3">
                      <Feather
                        name="link"
                        size={18}
                        color={
                          inviteLink
                            ? tailwindColors.info[500]
                            : tailwindColors.typography[400]
                        }
                      />
                      <Text
                        className={classNames("text-typography-900 text-base", {
                          "text-typography-400": !inviteLink,
                        })}
                      >
                        {t("inviteSheet.shareInviteLink")}
                      </Text>
                    </HStack>
                  </TouchableOpacity>
                  <View
                    className="h-[1px]"
                    style={{ backgroundColor: tailwindColors.typography[300] }}
                  />
                  <TouchableOpacity
                    className="px-4 py-4"
                    onPress={handleInviteByName}
                  >
                    <HStack className="items-center gap-3">
                      <UserRoundPlus
                        size={18}
                        color={tailwindColors.info[500]}
                      />
                      <Text className="text-typography-900 text-base">
                        {t("inviteSheet.inviteByName")}
                      </Text>
                    </HStack>
                  </TouchableOpacity>
                </Box>
              </Box>
            </ScrollView>
          </Box>
        </BottomSheet>
      )}
      {inviteLink ? (
        <View pointerEvents="none" style={styles.hiddenQrExport}>
          <QRCode
            value={inviteLink}
            size={QR_CODE_EXPORT_SIZE}
            ecl="H"
            logo={require("@/assets/images/icon-ko.png")}
            logoSize={Math.round(QR_CODE_EXPORT_SIZE * 0.35)}
            logoBackgroundColor={tailwindColors.background.white}
            logoMargin={2}
            logoBorderRadius={8}
            ref={(value: unknown) => {
              qrCodeExportRef.current = (value as QrCodeExportRef) ?? null;
            }}
            getRef={(value: unknown) => {
              qrCodeExportRef.current = (value as QrCodeExportRef) ?? null;
            }}
          />
        </View>
      ) : null}
      <NewChatModal />
      {!currentProjectInvitation && project && (
        <Tour
          isVisible={isTourVisible}
          steps={[
            {
              targetRef: inviteButtonRef,
              title: t("tour.step1.title"),
              description: t("tour.step1.description"),
              placement: "top",
            },
            {
              targetRef: createChatButtonRef,
              title: t("tour.step2.title"),
              description: t("tour.step2.description"),
              placement: "bottom",
            },
          ]}
          onComplete={() => {
            setIsTourVisible(false);
            mmkv.set(TOUR_COMPLETED_KEY, true);
          }}
        />
      )}

      <WelcomeTour
        isVisible={isWelcomeTourVisible}
        steps={[
          {
            title: t("tour.welcome.title"),
            description: t("tour.welcome.description"),
            arrowPosition: 2,
          },
          {
            targetRef: projectSelectionRef,
            title: t("tour.step1.title"),
            description: t("tour.step1.description"),
            placement: "bottom",
            arrowPosition: 6,
            customPadding: { vertical: -5 },
          },
          {
            targetRef: chatChannelRef,
            title: t("tour.step2.title"),
            description: t("tour.step2.description"),
            hint: t("tour.step2.hint"),
            placement: "bottom",
            arrowPosition: 2,
          },
          {
            targetRef: inviteButtonRef,
            title: t("tour.step3.title"),
            description: t("tour.step3.description"),
            placement: "bottom",
            arrowPosition: 2,
          },
          {
            targetRef: createChatButtonRef,
            title: t("tour.step4.title"),
            description: t("tour.step4.description"),
            placement: "bottom",
            arrowPosition: 1.1,
          },
          {
            targetRef: projectInfoRef,
            title: t("tour.step5.title"),
            description: t("tour.step5.description"),
            placement: "bottom",
            arrowPosition: 1.1,
          },
          ...(isPremiumUser
            ? [
                {
                  targetRef: newProjectRef,
                  title: t("tour.step6.title"),
                  description: t("tour.step6.description"),
                  placement: "bottom" as const,
                  arrowPosition: 2.4,
                },
              ]
            : []),
          {
            targetRef: settingRef,
            title: t("tour.step7.title"),
            description: t("tour.step7.description"),
            placement: "top",
            arrowPosition: 1.5,
          },
          {
            title: t("tour.finish.title"),
            description: t("tour.finish.description"),
            arrowPosition: 2,
          },
        ]}
        onComplete={() => {
          setIsWelcomeTourVisible(false);
          updateCurrentUserMutation.mutate({
            configurations: { showTourGuide: false },
          });
        }}
      />

      {selectedProjectForModal && (
        <ProjectAddedModal
          visible={!!selectedProjectForModal}
          project={selectedProjectForModal}
          onClose={() => setSelectedProjectForModal(null)}
          onGoToProject={() => {
            // Get invitationId from project's invitation_id
            const invitationId = selectedProjectForModal?.invitation_id;

            // Fire mutation in background (non-blocking)
            if (invitationId) {
              acknowledgeInvitationMutation.mutate(invitationId);
            }

            setSelectedProjectForModal(null);
          }}
          onLeaveProject={async () => {
            if (
              !selectedProjectForModal?.jiraProjectId ||
              !currentUser?.user_uuid
            ) {
              return;
            }
            try {
              await removeUserMutation.mutateAsync({
                projectId: selectedProjectForModal.jiraProjectId,
                userId: currentUser.user_uuid,
              });
              const updatedProjectsData = await handleRefetchProjects();
              const updatedProjects = updatedProjectsData.data?.projects || [];

              // Select first project if available
              if (updatedProjects.length > 0) {
                const firstProject = updatedProjects[0];
                setProject(firstProject || null);
                router.replace({
                  pathname: "/project/[id]/(tabs)",
                  params: {
                    id: firstProject?.id || -1,
                  },
                });
              } else {
                // No projects left, set project to null
                setProject(null);
                router.replace({
                  pathname: "/project/[id]/(tabs)",
                  params: {
                    id: -1,
                  },
                });
              }

              setSelectedProjectForModal(null);
            } catch (error) {
              Logger.error("Failed to leave project", error);
            }
          }}
        />
      )}
      {removeUserMutation.isPending && <LoadingIndicator mode="light" />}
    </Box>
  );
};

export default ProjectsScreen;
