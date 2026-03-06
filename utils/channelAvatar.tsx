import CustomAvatar from "@/components/CustomAvatar";
import { CHANNEL_TYPE } from "@/constants";
import { getChannelType, getLeftUserNameFromCachedMetaData } from "@/utils";
import type { GroupChannel } from "@sendbird/chat/groupChannel";
import { Avatar } from "@sendbird/uikit-react-native-foundation";
import {
  getMembersExcludeMe,
  isDefaultCoverImage,
} from "@sendbird/uikit-utils";
import React from "react";

type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

const avatarSizeMap: Record<AvatarSize, number> = {
  xs: 24,
  sm: 32,
  md: 48,
  lg: 60,
  xl: 96,
  "2xl": 128,
};

/**
 * Renders the appropriate avatar for a channel based on its properties
 * @param channel - The GroupChannel to render avatar for
 * @param userId - The current user's ID
 * @param size - The avatar size token (default "lg")
 * @returns JSX element representing the channel avatar
 */
export const renderChannelAvatar = (
  channel: GroupChannel,
  userId: string,
  size: AvatarSize = "lg",
): React.ReactElement => {
  // If there's a custom cover image, use it
  if (!isDefaultCoverImage(channel.coverUrl || "")) {
    return (
      <Avatar
        uri={channel.coverUrl}
        size={avatarSizeMap[size]}
        containerStyle={{
          borderWidth: 1,
          borderColor: "#E0E0E0",
          borderRadius: avatarSizeMap[size] / 2,
        }}
      />
    );
  }
  // Get channel type from channel data
  const channelType = getChannelType(channel.data);

  // 1:1 chat (direct message), use other member's profile
  if (channelType === CHANNEL_TYPE.DIRECT) {
    if (channel.memberCount <= 1) {
      const currentUser = channel.members?.[0];
      const leftUserName = getLeftUserNameFromCachedMetaData(
        channel.cachedMetaData,
        channel.data,
      );

      if (leftUserName) {
        return <CustomAvatar userName={leftUserName} size={size} />;
      }

      return (
        <CustomAvatar
          userName={currentUser?.nickname || ""}
          profileUrl={currentUser?.profileUrl || ""}
          size={size}
        />
      );
    }

    const otherUser = channel.members.find(
      (member) => member.userId !== userId,
    );
    return (
      <CustomAvatar
        userName={otherUser?.nickname || ""}
        profileUrl={otherUser?.profileUrl || ""}
        size={size}
      />
    );
  }

  // Group chat without a cover image, fallback to initials-based avatar.
  const membersExcludeMe = getMembersExcludeMe(channel, userId);
  const fallbackGroupName =
    channel.name?.trim() ||
    membersExcludeMe
      .map((member) => member.nickname || "")
      .filter(Boolean)
      .slice(0, 2)
      .join(" ") ||
    "Group";
  return <CustomAvatar userName={fallbackGroupName} size={size} />;
};
