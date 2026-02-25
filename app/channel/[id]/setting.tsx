import { addUserToChannel, removeUserFromChannel } from "@/api/channel_users";
import CustomGroupChannelSettingsInfo from "@/components/CustomGroupChannelSettingsInfo";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import useGetUsers from "@/hooks/useGetUsers";
import { projectState } from "@/recoil/projectState";
import { GroupChannelHandler } from "@sendbird/chat/groupChannel";
import React, { useEffect, useRef } from "react";

import { useGroupChannel } from "@sendbird/uikit-chat-hooks";
import {
  createGroupChannelSettingsFragment,
  useSendbirdChat,
} from "@sendbird/uikit-react-native";

import Logger from "@/api/Logger";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRecoilState } from "recoil";

const GroupChannelSettingsFragment = createGroupChannelSettingsFragment({
  Info: CustomGroupChannelSettingsInfo,
});
const GroupChannelSettingsScreen = () => {
  const { id } = useLocalSearchParams();
  const channelUrl = id as string;
  const router = useRouter();
  const { sdk, currentUser } = useSendbirdChat();
  const { channel } = useGroupChannel(sdk, channelUrl);
  const [project] = useRecoilState(projectState);
  const { data: currentAppUser } = useGetCurrentUser();
  const { users } = useGetUsers(project?.jiraProjectId || "");

  // Track processed users to avoid duplicate API calls
  const processedUsersRef = useRef<Set<string>>(new Set());

  // Set up channel handler to detect when users join or leave
  useEffect(() => {
    if (!sdk || !channel || !currentUser || !currentAppUser || !project) return;

    const handlerId = `channel-handler-${channelUrl}`;
    const channelHandler = new GroupChannelHandler({
      onUserJoined: (eventChannel, joinedUser) => {
        // Only process if this is the correct channel and not the current user
        if (
          eventChannel.url === channelUrl &&
          joinedUser.userId !== currentUser.userId
        ) {
          // Find the user_uuid by matching Sendbird userId
          // Sendbird userId can be: user_uuid (if includes "sms|"), sendbird_user_id, or display_name
          const matchedUser = users.find((user) => {
            const sendbirdUserId = user.sendbirdUser?.user_id;
            return (
              sendbirdUserId === joinedUser.userId ||
              user.user_uuid === joinedUser.userId ||
              user.sendbird_user_id === joinedUser.userId ||
              user.display_name === joinedUser.userId
            );
          });

          if (
            matchedUser &&
            !processedUsersRef.current.has(joinedUser.userId)
          ) {
            processedUsersRef.current.add(joinedUser.userId);

            // Call API to add user to channel
            addUserToChannel(channelUrl, {
              user_uuid: matchedUser.user_uuid,
              jira_project_id: project.jiraProjectId,
            }).catch((error) => {
              Logger.error(
                `Error adding user to channel via API: channelUrl=${channelUrl}, userId=${joinedUser.userId}, user_uuid=${matchedUser.user_uuid}`,
                error,
              );
              // Remove from processed set on error so we can retry
              processedUsersRef.current.delete(joinedUser.userId);
            });
          }
        }
      },
      onUserLeft: (eventChannel, leftUser) => {
        // Only process if this is the correct channel
        if (eventChannel.url === channelUrl) {
          // Handle current user separately
          if (leftUser.userId === currentUser.userId && currentAppUser) {
            // Remove current user from channel via API
            removeUserFromChannel(channelUrl, currentAppUser.user_uuid).catch(
              (error) => {
                Logger.error(
                  `Error removing current user from channel via API: channelUrl=${channelUrl}, userId=${leftUser.userId}, user_uuid=${currentAppUser.user_uuid}`,
                  error,
                );
              },
            );
          } else {
            // Find the user_uuid by matching Sendbird userId for other users
            // Sendbird userId can be: user_uuid (if includes "sms|"), sendbird_user_id, or display_name
            const matchedUser = users.find((user) => {
              const sendbirdUserId = user.sendbirdUser?.user_id;
              return (
                sendbirdUserId === leftUser.userId ||
                user.user_uuid === leftUser.userId ||
                user.sendbird_user_id === leftUser.userId ||
                user.display_name === leftUser.userId
              );
            });

            if (matchedUser) {
              // Remove user from channel via API
              removeUserFromChannel(channelUrl, matchedUser.user_uuid).catch(
                (error) => {
                  Logger.error(
                    `Error removing user from channel via API: channelUrl=${channelUrl}, userId=${leftUser.userId}, user_uuid=${matchedUser.user_uuid}`,
                    error,
                  );
                },
              );
            }
          }
        }
        // Remove from processed set when user leaves
        processedUsersRef.current.delete(leftUser.userId);
      },
    });

    sdk.groupChannel.addGroupChannelHandler(handlerId, channelHandler);

    return () => {
      sdk.groupChannel.removeGroupChannelHandler(handlerId);
    };
  }, [sdk, channel, channelUrl, currentUser, currentAppUser, project, users]);

  if (!channel) return null;

  return (
    <GroupChannelSettingsFragment
      channel={channel}
      onPressHeaderLeft={() => {
        // Navigate back
        router.back();
      }}
      onPressMenuModeration={() => {
        // Navigate to group channel moderation
        // navigation.push(Routes.GroupChannelModeration, params);
      }}
      onPressMenuMembers={() => {
        // Navigate to group channel members
        // navigation.push(Routes.GroupChannelMembers, params);
        router.navigate({
          pathname: "/channel/[id]/members",
          params: { id: channelUrl },
        });
      }}
      onPressMenuSearchInChannel={() => {
        // Navigate to group channel search
        // navigation.push(Routes.MessageSearch, params);
      }}
      onPressMenuLeaveChannel={() => {
        // Remove user from channel via API when leaving
        // This is a backup in case the channel handler doesn't fire
        if (currentAppUser && project) {
          removeUserFromChannel(channelUrl, currentAppUser.user_uuid).catch(
            (error) => {
              // Log error but don't block navigation
              console.error("Error removing user from channel via API:", error);
            },
          );
        }
        router.navigate({
          pathname: "/project/[id]/(tabs)",
          params: {
            id: project?.id || "",
          },
        });
      }}
      onPressMenuNotification={() => {
        // Navigate to group channel notifications
        // navigation.navigate(Routes.GroupChannelNotifications, params);
        router.navigate({
          pathname: "/channel/[id]/notification",
          params: { id: channelUrl },
        });
      }}
    />
  );
};

export default GroupChannelSettingsScreen;
