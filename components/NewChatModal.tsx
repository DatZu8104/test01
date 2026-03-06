import { addUserToChannel } from "@/api/channel_users";
import Logger from "@/api/Logger";
import type { GetProjectsResult } from "@/api/projects";
import { enableProjectChannelAutoInvite } from "@/api/projects";
import type { User as SendbirdUser } from "@/api/sendbird";
import BottomSheet from "@/components/BottomSheet";
import RoundedTransparentButton from "@/components/RoundedTransparentButton";
import { Icon } from "@/components/ui/icon";
import { CHANNEL_TYPE, DEFAULT_GROUP_NAME } from "@/constants";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import type { User as ExtendedUser } from "@/hooks/useGetUsers";
import useGetUsers from "@/hooks/useGetUsers";
import type { GroupChannel } from "@/local_packages/chat/groupChannel";
import { MyMemberStateFilter } from "@/local_packages/chat/groupChannel";
import { useSendbirdChat } from "@/local_packages/uikit-react-native/src";
import { chatState } from "@/recoil/chatState";
import { projectState } from "@/recoil/projectState";
import { refreshState } from "@/recoil/refreshState";
import { generateGroupChannelTitle } from "@/utils";
import { AntDesign, Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import classNames from "classnames";
import type { CameraType } from "expo-camera";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { Camera, ImageIcon, XIcon } from "lucide-react-native";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Dimensions,
  FlatList,
  Keyboard,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilState } from "recoil";
// import tailwindColors from "tailwindcss/colors";
import { tailwindColors } from "@/constants/Colors";
import Container from "./Container";
import CustomAvatar from "./CustomAvatar";
import Input from "./Input";
import LoadingIndicator from "./LoadingIndicator";
import { Avatar } from "./ui/avatar";
import { Box } from "./ui/box";
import { Center } from "./ui/center";
import { Divider } from "./ui/divider";
import { HStack } from "./ui/hstack";
import { SearchIcon } from "./ui/icon";
import { Text } from "./ui/text";
import { VStack } from "./ui/vstack";

const getImageExtensionFromUri = (uri: string): string => {
  const withoutQuery = uri.split("?")[0].toLowerCase();
  const lastDotIndex = withoutQuery.lastIndexOf(".");
  if (lastDotIndex === -1 || lastDotIndex === withoutQuery.length - 1) {
    return "jpg";
  }
  return withoutQuery.slice(lastDotIndex + 1);
};

const guessImageMimeType = (uri?: string): string => {
  if (!uri) return "image/jpeg";
  const ext = getImageExtensionFromUri(uri);
  return `image/${ext}`;
};

interface HttpErrorWithStatus {
  response?: {
    status?: number;
  };
}

const isConflictError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") {
    return false;
  }

  const httpError = error as HttpErrorWithStatus;
  return httpError.response?.status === 409;
};

const RadiusButton = ({ isChecked }: { isChecked: boolean }) => (
  <Box className="w-[20] h-[20] border border-gray-400 rounded-full flex justify-center items-center">
    {isChecked && (
      <Box className="w-[15] h-[15] bg-tertiary-0 rounded-full"></Box>
    )}
  </Box>
);

const styles = StyleSheet.create({
  publicGroupIconBadge: {
    position: "absolute",
    left: 10,
    top: 10,
    zIndex: 10,
    width: 32,
    height: 32,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tailwindColors.gray[300],
    backgroundColor: tailwindColors.badge.goldBadge,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarWrapper: {
    width: 180,
    height: 180,
    borderRadius: 90,
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  groupCameraIconWrapper: {
    width: 72,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
  },
  groupCameraLens: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 999,
    backgroundColor: tailwindColors.white,
  },
});

type GroupCreationFlowType = "private" | "public" | null;

const NewChatModal = () => {
  const { t } = useTranslation("project");
  const { t: tErrors } = useTranslation("errors");
  const [selectedUsers, setSelectedUsers] = useState<SendbirdUser[]>([]);
  const [mode, setMode] = useState<"group" | "channel-name" | "chat">("chat");
  const [groupCreationFlow, setGroupCreationFlow] =
    useState<GroupCreationFlowType>(null);
  const router = useRouter();
  const { sdk } = useSendbirdChat();
  const [channelName, setChannelName] = useState<string>("");
  const [chat, setChat] = useRecoilState(chatState);
  const insets = useSafeAreaInsets();
  const window = Dimensions.get("window");
  const [showCamera, setShowCamera] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [avatarUri, setAvatarUri] = useState<string | undefined>(undefined);
  const [isActionSheetOpen, setIsActionSheetOpen] = useState(false);
  const [project, setProject] = useRecoilState(projectState);
  const { data: currentUser } = useGetCurrentUser();
  const {
    users: allUsers,
    isLoading,
    isFetching,
  } = useGetUsers(project?.jiraProjectId || "");
  const users = useMemo(
    () =>
      allUsers?.filter((user) => currentUser?.user_uuid !== user?.user_uuid) ??
      [],
    [allUsers, currentUser?.user_uuid],
  );
  const [filteredUsers, setFilteredUsers] = useState<SendbirdUser[]>([]);
  const [channelExist, setChannelExist] = useState<GroupChannel | null>(null);
  const isOpen = chat.isCreateModalOpen;
  const [isFlashOn, setIsFlashOn] = useState(false);
  const [facing, setFacing] = useState<CameraType>("back");
  const [, setRefresh] = useRecoilState(refreshState);
  const [isLoadingCreateChannel, setIsLoadingCreateChannel] = useState(false);
  const [isCheckingChannel, setIsCheckingChannel] = useState(false);
  const queryClient = useQueryClient();
  const isProjectCreator = Boolean(
    project?.createdBy &&
      currentUser &&
      project.createdBy === currentUser.user_uuid,
  );
  const isPrivateGroupFlow = groupCreationFlow === "private";
  const isPublicGroupFlow = groupCreationFlow === "public";
  const normalizedChannelName = channelName.trim();
  const hasSelectedPrivateGroupUsers = selectedUsers.length > 0;
  const shouldShowHeaderAction =
    mode !== "chat" &&
    (mode === "group"
      ? hasSelectedPrivateGroupUsers
      : isPublicGroupFlow || hasSelectedPrivateGroupUsers);
  const isSubmitDisabled =
    isLoadingCreateChannel ||
    isCheckingChannel ||
    isFetching ||
    (mode === "group" && !hasSelectedPrivateGroupUsers) ||
    (mode === "channel-name" && isPublicGroupFlow && !normalizedChannelName);

  // Use React Query cache - data is fresh for 24 hours (staleTime)
  // Only refetch if data is stale or explicitly needed
  // This prevents unnecessary API calls when opening modal frequently

  useEffect(() => {
    if (isOpen && !isLoading && !isFetching) {
      setFilteredUsers(users.map((user: ExtendedUser) => user.sendbirdUser!));
    }
  }, [isOpen, isLoading, isFetching, users]);

  const onClose = () => {
    setSelectedUsers([]);
    setChannelName("");
    setMode("chat");
    setGroupCreationFlow(null);
    setAvatarUri(undefined);
    setFilteredUsers([]);
    setChat({
      ...chat,
      isCreateModalOpen: false,
    });
    setChannelExist(null);
    setIsCheckingChannel(false);
  };

  const resetGroupSelectionState = (): void => {
    setSelectedUsers([]);
    setChannelExist(null);
  };

  const startPrivateGroupFlow = (): void => {
    setGroupCreationFlow("private");
    setMode("group");
    setChannelName("");
    setAvatarUri(undefined);
    resetGroupSelectionState();
  };

  const startPublicGroupFlow = (): void => {
    if (!isProjectCreator) {
      return;
    }

    setGroupCreationFlow("public");
    setMode("channel-name");
    resetGroupSelectionState();
  };

  const switchToPublicGroupFlow = (): void => {
    if (!isProjectCreator) {
      return;
    }

    setGroupCreationFlow("public");
    setMode("channel-name");
    // Private-only selected members are not compatible with public group flow.
    resetGroupSelectionState();
  };

  const switchToPrivateGroupFlow = (): void => {
    setGroupCreationFlow("private");
    setMode("group");
    // Start private flow fresh so user explicitly selects members.
    resetGroupSelectionState();
  };

  const cancel = () => {
    if (mode === "channel-name") {
      if (isPublicGroupFlow) {
        setMode("chat");
        setGroupCreationFlow(null);
        return;
      }
      setMode("group");
      return;
    }
    if (mode === "group") {
      setMode("chat");
      setGroupCreationFlow(null);
      setSelectedUsers([]);
      setChannelName("");
      setAvatarUri(undefined);
      setChannelExist(null);
      return;
    }
    onClose();
    setChannelExist(null);
  };

  const filterUser = (text: string) => {
    setFilteredUsers(
      users
        .map((user: ExtendedUser) => user.sendbirdUser!)
        .filter(({ user_id }) =>
          user_id.toLocaleLowerCase().includes(text.toLocaleLowerCase()),
        )
        .filter(({ user_id }) => user_id !== sdk.currentUser?.userId),
    );
  };

  const selectUser = async (user: SendbirdUser) => {
    // Prevent multiple clicks while checking or creating channel
    if (isCheckingChannel || isLoadingCreateChannel) return;

    if (mode === "chat") {
      try {
        setIsCheckingChannel(true);
        const channelExist = await checkChannelExistByUserIds(
          [user.user_id, sdk.currentUser?.userId || ""],
          CHANNEL_TYPE.DIRECT,
        );

        if (channelExist) {
          router.navigate({
            pathname: "/channel/[id]",
            params: { id: channelExist.url },
          });
          onClose();
          return;
        } else {
          // Keep isCheckingChannel true while creating to prevent duplicate clicks
          // Generate channel name from both users for push notification
          const directMessageChannelName = [
            user.nickname || user.nick_name || "",
            sdk.currentUser?.nickname || "",
          ]
            .filter(Boolean)
            .join(", ");
          createGroupChatForUsers(
            [user.user_id],
            directMessageChannelName,
            "",
            CHANNEL_TYPE.DIRECT,
          );
          return;
        }
      } catch (error) {
        setIsCheckingChannel(false);
        throw error;
      }
    }
    const newSelectedUsers = !selectedUsers.find(
      (_user) => _user.user_id === user.user_id,
    )
      ? selectedUsers.concat([user])
      : selectedUsers.filter((_user) => _user.user_id !== user.user_id);
    setSelectedUsers(newSelectedUsers);

    // If no users selected, clear channelExist
    if (newSelectedUsers.length === 0) {
      setChannelExist(null);
      return;
    }

    try {
      setIsCheckingChannel(true);
      const channelExist = await checkChannelExistByUserIds([
        ...newSelectedUsers.map((user) => user.user_id),
        sdk.currentUser?.userId || "",
      ]);
      setChannelExist(channelExist);
    } finally {
      setIsCheckingChannel(false);
    }
  };

  const createGroupChatForUsers = async (
    invitedUserIds: string[],
    channelName?: string,
    coverUrl?: string,
    channelType?: string,
  ) => {
    if (mode === "group") {
      setMode("channel-name");
      return;
    }
    if (!project) {
      console.error("No project selected");
      return;
    }

    try {
      setIsLoadingCreateChannel(true);
      if (channelType === CHANNEL_TYPE.DIRECT) {
        const existingChannelUrl = await checkChannelExistByUserIds(
          [...invitedUserIds, sdk.currentUser?.userId || ""],
          CHANNEL_TYPE.DIRECT,
        );

        if (existingChannelUrl) {
          router.navigate({
            pathname: "/channel/[id]",
            params: { id: existingChannelUrl.url },
          });
          onClose();
          return;
        }
      }

      const DUMMY_AVATAR_COLORS = [
        {
          color: tailwindColors.amber[900],
          backgroundColor: tailwindColors.amber[200],
        },
        {
          color: tailwindColors.cyan[900],
          backgroundColor: tailwindColors.cyan[200],
        },
        {
          color: tailwindColors.yellow[900],
          backgroundColor: tailwindColors.yellow[200],
        },
        {
          color: tailwindColors.red[900],
          backgroundColor: tailwindColors.red[200],
        },
        {
          color: tailwindColors.indigo[900],
          backgroundColor: tailwindColors.indigo[200],
        },
        {
          color: tailwindColors.lime[900],
          backgroundColor: tailwindColors.lime[200],
        },
        {
          color: tailwindColors.pink[900],
          backgroundColor: tailwindColors.pink[200],
        },
      ];

      const randomColor =
        DUMMY_AVATAR_COLORS[
          Math.floor(Math.random() * DUMMY_AVATAR_COLORS.length)
        ];

      const finalName =
        mode === "chat"
          ? channelName
          : channelName || `${DEFAULT_GROUP_NAME} - ${Date.now()}`;

      const data = await sdk.groupChannel.createChannel({
        invitedUserIds,
        name: finalName,
        data: JSON.stringify({
          ...randomColor,
          channelType: channelType,
          isPublicGroup:
            channelType === CHANNEL_TYPE.GROUP && isPublicGroupFlow,
        }),
      });

      const isPublicGroupCreationRequest =
        channelType === CHANNEL_TYPE.GROUP && isPublicGroupFlow;
      let wasAutoInviteEnabled = false;

      if (avatarUri) {
        const mimeType = guessImageMimeType(avatarUri);
        const ext = getImageExtensionFromUri(avatarUri);
        const fileName = `channel_cover_${Date.now()}.${ext}`;

        try {
          await data.updateChannel({
            coverImage: {
              uri: avatarUri,
              name: fileName,
              type: mimeType,
            },
          });
        } catch (error) {
          console.error("Error updating channel cover image:", error);
        }
      }

      if (isPublicGroupCreationRequest) {
        const creatorUserUuid = currentUser?.user_uuid;
        if (!creatorUserUuid) {
          throw new Error(
            "Missing current user UUID for public group creation",
          );
        }

        try {
          await addUserToChannel(data.url, {
            user_uuid: creatorUserUuid,
            jira_project_id: project.jiraProjectId,
          });
        } catch (error) {
          // Non-fatal: creator may already be associated with this channel.
          if (!isConflictError(error)) {
            throw error;
          }
        }

        try {
          await enableProjectChannelAutoInvite(project.jiraProjectId, data.url);
          wasAutoInviteEnabled = true;
        } catch (error) {
          Logger.error(
            "NewChatModal: Failed to enable project channel auto invite",
            error,
          );
        }
      } else {
        // Map sendbird user IDs back to user UUIDs for the API
        const invitedUserUUIDs = invitedUserIds
          .map((sendbirdUserId) => {
            const user = allUsers?.find(
              (u) =>
                u.sendbirdUser?.user_id === sendbirdUserId ||
                u.user_uuid === sendbirdUserId,
            );
            return user?.user_uuid;
          })
          .filter((uuid): uuid is string => uuid !== undefined);

        // Add all users (including current user) to the channel via the API
        const allUserUUIDs = [
          ...invitedUserUUIDs,
          ...(currentUser?.user_uuid ? [currentUser.user_uuid] : []),
        ];

        // Add each user to the channel
        await Promise.all(
          allUserUUIDs.map((userUuid) =>
            addUserToChannel(data.url, {
              user_uuid: userUuid,
              jira_project_id: project.jiraProjectId,
            }).catch((error) =>
              Logger.error(
                "NewChatModal: Error adding user to channel:",
                error,
              ),
            ),
          ),
        );
      }

      // Optimistically update React Query cache - no need to refetch API
      queryClient.setQueryData<GetProjectsResult>(["projects"], (oldData) => {
        if (!oldData) return oldData;

        return {
          ...oldData,
          projects: oldData.projects.map((proj) =>
            proj.jiraProjectId === project.jiraProjectId
              ? (() => {
                  const nextSendbirdChannelIds = (
                    proj.sendbirdChannelIds || []
                  ).includes(data.url)
                    ? proj.sendbirdChannelIds || []
                    : [...(proj.sendbirdChannelIds || []), data.url];
                  const nextAutoInviteChannelIds =
                    isPublicGroupCreationRequest && wasAutoInviteEnabled
                      ? (proj.autoInviteChannelIds || []).includes(data.url)
                        ? proj.autoInviteChannelIds || []
                        : [...(proj.autoInviteChannelIds || []), data.url]
                      : proj.autoInviteChannelIds;

                  return {
                    ...proj,
                    sendbirdChannelIds: nextSendbirdChannelIds,
                    autoInviteChannelIds: nextAutoInviteChannelIds,
                  };
                })()
              : proj,
          ),
        };
      });

      const nextSendbirdChannelIds = (
        project.sendbirdChannelIds || []
      ).includes(data.url)
        ? project.sendbirdChannelIds || []
        : [...(project.sendbirdChannelIds || []), data.url];
      const nextAutoInviteChannelIds =
        isPublicGroupCreationRequest && wasAutoInviteEnabled
          ? (project.autoInviteChannelIds || []).includes(data.url)
            ? project.autoInviteChannelIds || []
            : [...(project.autoInviteChannelIds || []), data.url]
          : project.autoInviteChannelIds;

      setProject({
        ...project,
        sendbirdChannelIds: nextSendbirdChannelIds,
        autoInviteChannelIds: nextAutoInviteChannelIds,
      });

      setRefresh(true);

      router.navigate({
        pathname: "/channel/[id]",
        params: { id: data.url },
      });
      onClose();
    } catch (error) {
      console.error("Error creating channel:", error);
      alert(tErrors("chat.errorCreatingChannel"));
    } finally {
      setIsLoadingCreateChannel(false);
      setIsCheckingChannel(false);
    }
  };

  const takePicture = async () => {
    if (!permission || !permission.granted) {
      const { granted } = await requestPermission();
      if (!granted) {
        Alert.alert(
          tErrors("camera.permissionDenied"),
          tErrors("camera.cameraAccess"),
        );
        setIsActionSheetOpen(false);
        return;
      }
    }
    setIsActionSheetOpen(false);
    setShowCamera(true);
  };

  const pickImageFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        tErrors("camera.permissionDenied"),
        tErrors("camera.photoAccess"),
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
          tErrors("chat.noImageSelected"),
          tErrors("chat.noImageSelectedMessage"),
        );
        setIsActionSheetOpen(false);
        return;
      }
      setAvatarUri(result.assets[0].uri);
      setIsActionSheetOpen(false);
    } catch (error) {
      Alert.alert(tErrors("chat.selectionFailed"), (error as Error).message);
      setIsActionSheetOpen(false);
    }
  };

  const checkChannelExistByUserIds = async (
    userIds: string[],
    channelType?: string,
  ) => {
    try {
      const query = sdk.groupChannel.createMyGroupChannelListQuery({
        includeEmpty: true,
        myMemberStateFilter: MyMemberStateFilter.JOINED,
        channelUrlsFilter:
          (project?.sendbirdChannelIds || []).length > 0
            ? project?.sendbirdChannelIds
            : ["undefined"],
      });

      const channels = [];
      let hasMore = true;

      while (hasMore) {
        const nextChannels = await query.next();
        channels.push(...nextChannels);
        hasMore = query.hasNext;
      }

      const sortedUserIds = [...userIds].sort();
      for (const channel of channels) {
        const channelMemberIds = channel.members
          .map((member) => member.userId)
          .sort();
        const isSameMembers =
          channelMemberIds.length === sortedUserIds.length &&
          channelMemberIds.every((id, index) => id === sortedUserIds[index]);

        const channelData = channel.data ? JSON.parse(channel.data) : {};

        if (
          isSameMembers &&
          (!channelType || channelData.channelType === channelType)
        ) {
          return channel;
        }
      }

      return null;
    } catch (error) {
      console.error("Error checking existing channel:", error);
      return null;
    }
  };

  if (!isOpen) {
    return null;
  }

  const toggleCameraFacing = (): void => {
    setFacing((current) => (current === "back" ? "front" : "back"));
  };

  const handleCreateGroup = (): void => {
    const invitedUserIds = isPublicGroupFlow
      ? []
      : selectedUsers.map((user) => user.user_id);
    const finalChannelName = normalizedChannelName;

    if (isPublicGroupFlow) {
      if (!finalChannelName) {
        return;
      }

      Alert.alert(
        t("chat.createPublicGroupConfirmTitle", {
          defaultValue: "Create Group?",
        }),
        t("chat.createPublicGroupConfirmMessage", {
          defaultValue: "All project members will be added into this group.",
        }),
        [
          {
            text: t("chat.cancel", { defaultValue: "Cancel" }),
            style: "cancel",
          },
          {
            text: t("chat.confirm", { defaultValue: "Confirm" }),
            onPress: () => {
              createGroupChatForUsers(
                invitedUserIds,
                finalChannelName,
                "",
                CHANNEL_TYPE.GROUP,
              );
            },
          },
        ],
      );
      return;
    }

    createGroupChatForUsers(
      invitedUserIds,
      finalChannelName,
      "",
      CHANNEL_TYPE.GROUP,
    );
  };

  if (showCamera) {
    return (
      <Modal
        style={{ width: window.width, height: window.height }}
        animationType="slide"
        onRequestClose={onClose}
        className="flex-1"
      >
        <CameraView
          facing={facing}
          style={{ flex: 1 }}
          ratio="4:3"
          flash={isFlashOn ? "on" : "off"}
          ref={cameraRef}
        >
          <SafeAreaView className="flex-1 flex-col">
            <Box className="flex-1 flex flex-col justify-between items-center">
              <Box className="w-full flex flex-row justify-between items-center px-6">
                <RoundedTransparentButton
                  icon={
                    <AntDesign
                      name="left"
                      size={20}
                      color={tailwindColors.white}
                    />
                  }
                  onPress={() => setShowCamera(false)}
                />

                <HStack className="gap-2">
                  <RoundedTransparentButton
                    icon={
                      <Ionicons
                        name={isFlashOn ? "flash-off" : "flash"}
                        size={20}
                        color={tailwindColors.white}
                      />
                    }
                    className={classNames({
                      "bg-warning-500": !isFlashOn,
                    })}
                    onPress={() => setIsFlashOn(!isFlashOn)}
                  />
                  <RoundedTransparentButton
                    icon={
                      <Ionicons
                        name="reload"
                        size={20}
                        color={tailwindColors.white}
                      />
                    }
                    onPress={toggleCameraFacing}
                  />
                </HStack>
              </Box>
              <TouchableOpacity
                onPress={async () => {
                  const data = await cameraRef.current?.takePictureAsync({
                    base64: true,
                    quality: 0.6,
                  });

                  if (data?.uri) {
                    setAvatarUri(data?.uri);
                    setShowCamera(false);
                  }
                }}
                className="p-[2] rounded-full border-4 border-white opacity-85 flex justify-center items-center"
              >
                <Box className="p-8 rounded-full bg-background-white" />
              </TouchableOpacity>
            </Box>
          </SafeAreaView>
        </CameraView>
      </Modal>
    );
  }

  return (
    <>
      <Modal
        style={{ width: window.width, height: window.height }}
        className="relative z-50"
        // transparent
        animationType="slide"
        onRequestClose={() => {
          // If action sheet is open, close it first
          if (isActionSheetOpen) {
            setIsActionSheetOpen(false);
          } else {
            // Otherwise close the entire modal
            onClose();
          }
        }}
        visible={isOpen}
      >
        <Container
          as={Box}
          style={{
            width: window.width,
            height: window.height,
            paddingTop: insets.top,
          }}
          onTouchStart={() => Keyboard.dismiss()}
          className={classNames("z-50", {
            "bg-white": mode === "chat",
            "bg-secondary-100": mode !== "chat",
          })}
        >
          <VStack className="gap-4">
            <HStack className="relative justify-center items-center">
              <TouchableOpacity className="absolute left-0" onPress={cancel}>
                <Text className="color-tertiary-0" size="lg">
                  {mode === "chat" ? t("chat.cancel") : t("chat.back")}
                </Text>
              </TouchableOpacity>
              <Text className="text-typography-900" size="xl">
                {mode === "group"
                  ? t("chat.newPrivateGroup", {
                      defaultValue: "New private group",
                    })
                  : mode === "channel-name"
                    ? isPublicGroupFlow
                      ? t("chat.newPublicGroup", {
                          defaultValue: "New public group",
                        })
                      : t("chat.newPrivateGroup", {
                          defaultValue: "New private group",
                        })
                    : t("chat.newChat")}
              </Text>
              {shouldShowHeaderAction && (
                <TouchableOpacity
                  disabled={isSubmitDisabled}
                  className={classNames("absolute right-0", {
                    "opacity-60": isSubmitDisabled,
                  })}
                  onPress={handleCreateGroup}
                >
                  <Text
                    className={classNames({
                      "color-tertiary-0":
                        mode === "group"
                          ? hasSelectedPrivateGroupUsers
                          : isPublicGroupFlow || hasSelectedPrivateGroupUsers,
                    })}
                    size="lg"
                  >
                    {mode === "channel-name"
                      ? t("chat.create")
                      : t("chat.next")}
                  </Text>
                </TouchableOpacity>
              )}
            </HStack>
            {mode !== "channel-name" && (
              <Input
                className="min-h-[40] h-auto"
                fieldProps={{
                  onChangeText: filterUser,
                  numberOfLines: 3,
                  style: {
                    height: "auto",
                  },
                  editable: !isFetching,
                }}
                icon={SearchIcon}
                placeholder={t("chat.searchUser")}
              />
            )}
          </VStack>
          {mode === "channel-name" && (
            <VStack className="gap-2">
              <HStack className="flex items-center justify-center">
                <TouchableOpacity
                  onPress={() => {
                    setIsActionSheetOpen(true);
                  }}
                  className="items-center mb-4"
                >
                  <Box className="relative mt-4">
                    <Avatar className="w-[180px] h-[180px] border border-gray-300 bg-white">
                      {avatarUri ? (
                        <View style={styles.avatarWrapper}>
                          <Image
                            source={{ uri: avatarUri }}
                            style={styles.avatarImage}
                          />
                        </View>
                      ) : (
                        <View style={styles.groupCameraIconWrapper}>
                          <Camera
                            size={72}
                            color={tailwindColors.gray[300]}
                            fill={tailwindColors.gray[300]}
                            strokeWidth={1.6}
                          />
                          <View style={styles.groupCameraLens} />
                        </View>
                      )}
                    </Avatar>
                    {isPublicGroupFlow && (
                      <Box style={styles.publicGroupIconBadge}>
                        <Ionicons
                          name="megaphone"
                          size={16}
                          color={tailwindColors.background.white}
                        />
                      </Box>
                    )}
                  </Box>
                  <Text className="text-typography-800 mt-2">
                    {t("chat.addGroupIcon")}
                  </Text>
                </TouchableOpacity>
              </HStack>
              <Text className="text-typography-900 mt-2" size="lg">
                {isPublicGroupFlow
                  ? t("chat.groupNameRequired", {
                      defaultValue: "Group name",
                    })
                  : t("chat.groupNameOptional")}
              </Text>
              <Input
                className="min-h-[40] h-auto rounded-lg bg-white"
                variant="outline"
                useGSStyle={true}
                size="xl"
                value={channelName}
                fieldProps={{
                  onChangeText: (text) => {
                    setChannelName(text);
                  },
                  numberOfLines: 3,
                  style: {
                    height: "auto",
                  },
                }}
                placeholder={t("chat.charactersPlaceholder")}
              />
              {isPublicGroupFlow && (
                <Text className="text-typography-500 mt-2" size="sm">
                  {t("chat.publicGroupHintPrefix", {
                    defaultValue:
                      "All project members will be added to the group. To invite specific users only,",
                  })}{" "}
                  <Text
                    className="underline color-info-500"
                    onPress={switchToPrivateGroupFlow}
                  >
                    {t("chat.switchToPrivateGroup", {
                      defaultValue: "create a private group instead.",
                    })}
                  </Text>
                </Text>
              )}
              {isPrivateGroupFlow && (
                <>
                  <Text className="text-typography-900 mt-2" size="lg">
                    {t("chat.members")}
                  </Text>
                  {channelExist && (
                    <Box className="mt-2 bg-info-0 border border-info-200 rounded-xl p-3">
                      <Text className="text-typography-700">
                        {t("chat.channelAlreadyExists")}{" "}
                        <Text
                          className="font-semibold color-info-500 underline"
                          onPress={() => {
                            router.navigate({
                              pathname: "/channel/[id]",
                              params: { id: channelExist.url },
                            });
                            setChannelExist(null);
                            onClose();
                          }}
                        >
                          {generateGroupChannelTitle(
                            channelExist.members,
                            channelExist.memberCount,
                            channelExist.name,
                            channelExist.data,
                            sdk.currentUser?.userId,
                          )}
                        </Text>{" "}
                        {t("chat.channelWithTheseUsers")}
                      </Text>
                    </Box>
                  )}
                </>
              )}
            </VStack>
          )}
          {selectedUsers.length > 0 && (
            <>
              {mode !== "channel-name" && <Divider className="mt-4 mb-2" />}
              <Box
                className={classNames("bg-white", {
                  "border border-outline-200 rounded-2xl p-3 mt-2":
                    mode === "group" ||
                    (mode === "channel-name" && isPrivateGroupFlow),
                })}
              >
                <Box
                  className={classNames(
                    "flex flex-row flex-wrap gap-3 w-full",
                    {
                      "my-2": !(
                        mode === "group" ||
                        (mode === "channel-name" && isPrivateGroupFlow)
                      ),
                    },
                  )}
                >
                  {selectedUsers.map((_user) => (
                    <HStack
                      className="items-center gap-2 rounded-full border border-info-200 pr-2 min-w-[50] bg-info-0 p-[2px]"
                      key={_user.user_id}
                    >
                      <CustomAvatar
                        profileUrl={_user.profile_url}
                        userName={_user.nickname}
                        size="sm"
                      />
                      <Text className="color-info-600">{_user.nickname}</Text>
                      <TouchableOpacity
                        onPress={() => selectUser(_user)}
                        className="rounded-full p-1"
                      >
                        <Icon as={XIcon} size="md" className="color-info-600" />
                      </TouchableOpacity>
                    </HStack>
                  ))}
                </Box>
              </Box>
              {mode === "channel-name" &&
                isPrivateGroupFlow &&
                isProjectCreator && (
                  <Text className="text-typography-500 mt-2" size="sm">
                    {t("chat.privateGroupHintPrefix", {
                      defaultValue:
                        "Would you like to invite all project members into this group?",
                    })}{" "}
                    <Text
                      className="underline color-info-500"
                      onPress={switchToPublicGroupFlow}
                    >
                      {t("chat.switchToPublicGroup", {
                        defaultValue: "Create a public group instead.",
                      })}
                    </Text>
                  </Text>
                )}
            </>
          )}
          {(isLoading || isFetching) && (
            <Center>
              <LoadingIndicator hideOverlay />
            </Center>
          )}
          {!isLoading && !isFetching && mode !== "channel-name" && (
            <Box className="flex-1 mt-4 ">
              <FlatList
                className="flex-1"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                  paddingBottom: 100,
                }}
                data={filteredUsers}
                keyExtractor={(user) => user.user_id}
                ListHeaderComponent={() => (
                  <VStack className="gap-4">
                    <Divider />
                    {mode === "chat" && (
                      <>
                        <TouchableOpacity
                          className={classNames(
                            "flex flex-row items-center gap-4",
                            {
                              "opacity-60": !isProjectCreator,
                            },
                          )}
                          disabled={!isProjectCreator}
                          onPress={startPublicGroupFlow}
                        >
                          <Ionicons
                            name="megaphone"
                            size={20}
                            color={
                              isProjectCreator
                                ? tailwindColors.info[500]
                                : tailwindColors.info[300]
                            }
                          />
                          <Text
                            className={classNames({
                              "text-info-500": isProjectCreator,
                              "text-info-300": !isProjectCreator,
                            })}
                            size="lg"
                          >
                            {t("chat.newPublicGroup", {
                              defaultValue: "New public group",
                            })}
                          </Text>
                        </TouchableOpacity>
                        <>
                          <Divider />
                          <TouchableOpacity
                            className="flex flex-row items-center gap-4"
                            onPress={startPrivateGroupFlow}
                          >
                            <Ionicons
                              name="lock-closed"
                              size={20}
                              color={tailwindColors.info[500]}
                            />
                            <Text className="text-info-500" size="lg">
                              {t("chat.newPrivateGroup", {
                                defaultValue: "New private group",
                              })}
                            </Text>
                          </TouchableOpacity>
                        </>
                        <Divider />
                      </>
                    )}
                  </VStack>
                )}
                renderItem={({ item: user }) => (
                  <TouchableOpacity
                    onPress={() => selectUser(user)}
                    disabled={isCheckingChannel || isLoadingCreateChannel}
                    style={{
                      opacity:
                        isCheckingChannel || isLoadingCreateChannel ? 0.5 : 1,
                    }}
                  >
                    <HStack className="gap-3 items-center flex flex-row py-2">
                      <CustomAvatar
                        profileUrl={user.profile_url}
                        userName={user.nickname}
                        size="md"
                      />
                      <Box className="flex-1">
                        <HStack className="items-center justify-between">
                          <Box>
                            <Text className="font-semibold mt-2" size="lg">
                              {user.nickname || user.user_id}
                            </Text>
                          </Box>
                          {mode === "group" && (
                            <RadiusButton
                              isChecked={
                                !!selectedUsers.find(
                                  (_user) => _user.user_id === user.user_id,
                                )
                              }
                            />
                          )}
                        </HStack>
                        <Divider className="mt-6" />
                      </Box>
                    </HStack>
                  </TouchableOpacity>
                )}
              />
            </Box>
          )}
          {isActionSheetOpen && (
            <BottomSheet
              enablePanDownToClose
              snapPoints={["20%"]}
              index={0}
              isBackdropVisible={true}
              onClose={() => setIsActionSheetOpen(false)}
            >
              <Box className="px-4 gap-4">
                <Box className="flex flex-row justify-between items-center">
                  <Text className="text-typography-900 text-2xl font-semibold">
                    {t("chat.addGroupIcon")}
                  </Text>
                  <Pressable onPress={() => setIsActionSheetOpen(false)}>
                    <Icon
                      as={XIcon}
                      size="xl"
                      className="color-typography-900"
                    />
                  </Pressable>
                </Box>
                <Box className="flex gap-4 px-2">
                  <TouchableOpacity
                    onPress={takePicture}
                    className="flex flex-row items-center gap-2"
                  >
                    <Icon as={Camera} size="sm" />
                    <Text className="text-typography-700" size="lg">
                      {t("chat.takePhoto")}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={pickImageFromGallery}
                    className="flex flex-row items-center gap-2"
                  >
                    <Icon as={ImageIcon} size="sm" />
                    <Text className="text-typography-700" size="lg">
                      {t("chat.choosePhoto")}
                    </Text>
                  </TouchableOpacity>
                </Box>
              </Box>
            </BottomSheet>
          )}
          {(isLoadingCreateChannel || isCheckingChannel) && (
            <LoadingIndicator backgroundColor="bg-transparent" size={60} />
          )}
        </Container>
      </Modal>
    </>
  );
};

export default NewChatModal;
