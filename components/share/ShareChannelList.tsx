import React, { useMemo } from "react";
import {
  ActivityIndicator,
  SectionList,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { useSendbirdChat } from "@sendbird/uikit-react-native";
import { useGroupChannelList } from "@sendbird/uikit-tools";

import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { CHANNEL_TYPE } from "@/constants";
import { tailwindColors } from "@/constants/Colors";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import useGetProjects from "@/hooks/react-query/useGetProjects";
import useGetUsers from "@/hooks/useGetUsers";
import {
  generateGroupChannelTitle,
  getChannelType,
  renderChannelAvatar,
} from "@/utils";
import type { Project } from "@/api/projects";
import type { User as ProjectMember } from "@/hooks/useGetUsers";
import type { GroupChannel } from "@sendbird/chat/groupChannel";

export type ShareDestination =
  | {
      key: string;
      type: "channel";
      channel: GroupChannel;
    }
  | {
      key: string;
      type: "member";
      member: ProjectMember;
      existingDirectChannel: GroupChannel | null;
    };

interface ShareDestinationSection {
  key: "channels" | "members";
  title: string;
  data: ShareDestination[];
}

type ShareChannelListProps = {
  projectId: string;
  searchQuery?: string;
  selectedDestinationKey: string | null;
  disabled: boolean;
  onDestinationSelect: (destination: ShareDestination) => void;
};

const sortChannelsByLatest = (channels: GroupChannel[]): GroupChannel[] =>
  [...channels].sort((a, b) => {
    const aTs = a.lastMessage?.createdAt || a.updatedAt || a.createdAt || 0;
    const bTs = b.lastMessage?.createdAt || b.updatedAt || b.createdAt || 0;
    return bTs - aTs;
  });

const RadioCircle = ({ selected }: { selected: boolean }) => (
  <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
    {selected ? <View style={styles.radioInner} /> : null}
  </View>
);

interface MessagePreview {
  message?: string;
  name?: string;
}

const getDirectMessageSubtitle = (
  channel: GroupChannel,
  t: (key: string, options?: Record<string, unknown>) => string,
): string => {
  const lastMessage = channel.lastMessage as MessagePreview | null;
  if (!lastMessage) {
    return t("shareIntake.noMessagesYet", {
      defaultValue: "No messages yet",
    });
  }

  const content = (lastMessage.message || lastMessage.name || "").trim();
  if (content) {
    return content;
  }

  return t("shareIntake.fileMessage", {
    defaultValue: "File",
  });
};

const getGroupSubtitle = (
  channel: GroupChannel,
  currentUserId: string,
  t: (key: string, options?: Record<string, unknown>) => string,
): string => {
  const memberNames = channel.members
    .filter((member) => member?.userId !== currentUserId)
    .map((member) => member?.nickname?.trim() || member?.userId?.trim() || "")
    .filter(Boolean);

  if (memberNames.length > 0) {
    return memberNames.join(", ");
  }

  return t("shareIntake.memberCount", {
    count: channel.memberCount,
    defaultValue: channel.memberCount === 1 ? "1 member" : "{{count}} members",
  });
};

const getMemberTitle = (member: ProjectMember): string =>
  member.display_name?.trim() || member.first_name?.trim() || member.user_uuid;

const getMemberSubtitle = (
  existingDirectChannel: GroupChannel | null,
  t: (key: string, options?: Record<string, unknown>) => string,
): string => {
  if (existingDirectChannel) {
    return getDirectMessageSubtitle(existingDirectChannel, t);
  }

  return t("shareIntake.startNewChat", {
    defaultValue: "Start new chat",
  });
};

interface ShareDestinationRowProps {
  destination: ShareDestination;
  currentUserId: string;
  selected: boolean;
  disabled: boolean;
  isFirstInSection: boolean;
  isLastInSection: boolean;
  onPress: () => void;
}

const ShareDestinationRow = ({
  destination,
  currentUserId,
  selected,
  disabled,
  isFirstInSection,
  isLastInSection,
  onPress,
}: ShareDestinationRowProps) => {
  const { t } = useTranslation("project");

  const title =
    destination.type === "channel"
      ? generateGroupChannelTitle(
          destination.channel.members,
          destination.channel.memberCount,
          destination.channel.name,
          destination.channel.data,
          currentUserId,
          destination.channel.cachedMetaData,
        )
      : getMemberTitle(destination.member);

  const subtitle =
    destination.type === "channel"
      ? getChannelType(destination.channel.data) === CHANNEL_TYPE.DIRECT
        ? getDirectMessageSubtitle(destination.channel, t)
        : getGroupSubtitle(destination.channel, currentUserId, t)
      : getMemberSubtitle(destination.existingDirectChannel, t);

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.rowCard,
        isFirstInSection && styles.rowCardFirst,
        isLastInSection && styles.rowCardLast,
        !isFirstInSection && styles.rowCardNoTopBorder,
        disabled && styles.rowDisabled,
      ]}
      activeOpacity={0.7}
    >
      <HStack className="items-center gap-3 p-3">
        <Box>
          {destination.type === "channel" ? (
            renderChannelAvatar(destination.channel, currentUserId)
          ) : destination.member.profile_url ? (
            <Image
              source={{ uri: destination.member.profile_url }}
              style={styles.memberAvatar}
              contentFit="cover"
            />
          ) : (
            <View style={styles.memberAvatarFallback}>
              <Text className="text-primary-300 font-semibold">
                {getMemberTitle(destination.member).charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
        </Box>
        <VStack className="flex-1">
          <Text
            size="md"
            className="text-primary-500 font-semibold"
            numberOfLines={1}
          >
            {title}
          </Text>
          <Text size="sm" className="text-primary-200" numberOfLines={1}>
            {subtitle}
          </Text>
        </VStack>
        <RadioCircle selected={selected} />
      </HStack>
      {!isLastInSection ? <Box style={styles.rowSeparator} /> : null}
    </TouchableOpacity>
  );
};

export const ShareChannelList = ({
  projectId,
  searchQuery = "",
  selectedDestinationKey,
  disabled,
  onDestinationSelect,
}: ShareChannelListProps) => {
  const { t } = useTranslation("project");
  const { sdk } = useSendbirdChat();
  const { groupChannels, initialized, loadMore } = useGroupChannelList(sdk);
  const { data: projectsData, isPending: isProjectsPending } = useGetProjects();
  const { data: currentUser } = useGetCurrentUser();
  const currentUserId =
    currentUser?.sendbird_user_id || currentUser?.user_uuid || "";
  const currentUserUuid = currentUser?.user_uuid || "";

  const selectedProject = useMemo<Project | undefined>(
    () => projectsData?.projects?.find((project) => project.id === projectId),
    [projectId, projectsData?.projects],
  );
  const { users: projectUsers, isLoading: isUsersLoading } = useGetUsers(
    selectedProject?.jiraProjectId || "",
  );

  const projectChannels = useMemo(() => {
    if (!selectedProject) return [];
    const projectChannelSet = new Set(selectedProject.sendbirdChannelIds || []);
    return sortChannelsByLatest(
      groupChannels.filter((channel) => projectChannelSet.has(channel.url)),
    );
  }, [groupChannels, selectedProject]);

  const directChannelByMemberId = useMemo(() => {
    const map = new Map<string, GroupChannel>();

    projectChannels.forEach((channel) => {
      if (getChannelType(channel.data) !== CHANNEL_TYPE.DIRECT) {
        return;
      }

      const otherMember = channel.members.find(
        (member) => member.userId !== currentUserId,
      );

      if (otherMember?.userId && !map.has(otherMember.userId)) {
        map.set(otherMember.userId, channel);
      }
    });

    return map;
  }, [currentUserId, projectChannels]);

  const sections = useMemo<ShareDestinationSection[]>(() => {
    if (!selectedProject) {
      return [];
    }

    const normalizedQuery = searchQuery.trim().toLowerCase();

    const channelItems: ShareDestination[] = projectChannels
      .map((channel) => {
        const title = generateGroupChannelTitle(
          channel.members,
          channel.memberCount,
          channel.name,
          channel.data,
          currentUserId,
          channel.cachedMetaData,
        );
        const subtitle =
          getChannelType(channel.data) === CHANNEL_TYPE.DIRECT
            ? getDirectMessageSubtitle(channel, t)
            : getGroupSubtitle(channel, currentUserId, t);

        return {
          key: `channel:${channel.url}`,
          type: "channel",
          channel,
          searchText: `${title} ${subtitle}`.toLowerCase(),
        } as ShareDestination & { searchText: string };
      })
      .filter((item) =>
        normalizedQuery ? item.searchText.includes(normalizedQuery) : true,
      )
      .map(({ searchText: _searchText, ...item }) => item);

    const memberItems: ShareDestination[] = projectUsers
      .filter((member) => member.user_uuid !== currentUserUuid)
      .map((member) => {
        const sendbirdUserId = member.sendbirdUser?.user_id || member.user_uuid;
        const existingDirectChannel =
          directChannelByMemberId.get(sendbirdUserId) || null;
        const title = getMemberTitle(member);
        const subtitle = getMemberSubtitle(existingDirectChannel, t);

        return {
          key: `member:${member.user_uuid}`,
          type: "member",
          member,
          existingDirectChannel,
          searchText: `${title} ${subtitle}`.toLowerCase(),
        } as ShareDestination & { searchText: string };
      })
      .filter((item) =>
        normalizedQuery ? item.searchText.includes(normalizedQuery) : true,
      )
      .map(({ searchText: _searchText, ...item }) => item);

    const nextSections: ShareDestinationSection[] = [];

    if (channelItems.length > 0) {
      nextSections.push({
        key: "channels",
        title: t("shareIntake.channelsHeader", {
          defaultValue: "Existing Chats",
        }),
        data: channelItems,
      });
    }

    if (memberItems.length > 0) {
      nextSections.push({
        key: "members",
        title: t("shareIntake.membersHeader", {
          defaultValue: "Members",
        }),
        data: memberItems,
      });
    }

    return nextSections;
  }, [
    currentUserId,
    currentUserUuid,
    directChannelByMemberId,
    projectChannels,
    projectUsers,
    searchQuery,
    selectedProject,
    t,
  ]);

  if (
    !initialized ||
    isProjectsPending ||
    (selectedProject && isUsersLoading)
  ) {
    return (
      <Box className="flex-1 items-center justify-center py-8">
        <ActivityIndicator size="large" />
        <Text className="text-primary-200 mt-2">
          {t("shareIntake.loadingChannels", {
            defaultValue: "Loading channels...",
          })}
        </Text>
      </Box>
    );
  }

  if (!selectedProject) {
    return (
      <Box className="flex-1 items-center justify-center py-8 px-6">
        <Text className="text-primary-200 text-center">
          {t("shareIntake.projectNotFound", {
            defaultValue: "Project not found",
          })}
        </Text>
      </Box>
    );
  }

  if (sections.length === 0) {
    return (
      <Box className="flex-1 items-center justify-center py-8 px-6">
        <Text className="text-primary-200 text-center">
          {searchQuery.trim()
            ? t("shareIntake.noDestinationSearchResults", {
                defaultValue: "No channels or members match your search",
              })
            : t("shareIntake.noDestinationsInProject", {
                defaultValue:
                  "No channels or members available in this project",
              })}
        </Text>
      </Box>
    );
  }

  return (
    <SectionList
      sections={sections}
      keyExtractor={(item) => item.key}
      renderSectionHeader={({ section }) => (
        <View style={styles.sectionHeader}>
          <Text
            size="md"
            className="font-medium color-typography-900"
            numberOfLines={1}
          >
            {section.title}
          </Text>
        </View>
      )}
      renderItem={({ item, index, section }) => (
        <ShareDestinationRow
          destination={item}
          currentUserId={currentUserId}
          selected={selectedDestinationKey === item.key}
          disabled={disabled}
          isFirstInSection={index === 0}
          isLastInSection={index === section.data.length - 1}
          onPress={() => onDestinationSelect(item)}
        />
      )}
      contentContainerStyle={styles.listContent}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (disabled) return;
        void loadMore();
      }}
      showsVerticalScrollIndicator={false}
      stickySectionHeadersEnabled={false}
    />
  );
};

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: 24,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  rowCard: {
    marginHorizontal: 16,
    backgroundColor: tailwindColors.background.white,
    borderWidth: 1,
    borderColor: tailwindColors.border[100],
  },
  rowCardFirst: {
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  rowCardLast: {
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  rowCardNoTopBorder: {
    marginTop: -1,
  },
  rowSeparator: {
    height: 1,
    backgroundColor: tailwindColors.border[100],
    marginLeft: 68,
  },
  rowDisabled: {
    opacity: 0.5,
  },
  memberAvatar: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: tailwindColors.background[100],
  },
  memberAvatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: tailwindColors.secondary[300],
    alignItems: "center",
    justifyContent: "center",
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: tailwindColors.primary[300],
    alignItems: "center",
    justifyContent: "center",
  },
  radioOuterSelected: {
    borderColor: tailwindColors.info[500],
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 999,
    backgroundColor: tailwindColors.info[500],
  },
});

export default ShareChannelList;
