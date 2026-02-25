import { GroupChannel } from "@sendbird/chat/groupChannel";
import { Entypo, Feather } from "@expo/vector-icons";
import { Lock } from "lucide-react-native";
import React, { Fragment, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRecoilValue } from "recoil";

import PopoverInput from "@/components/PopoverInput";
import { Box } from "@/components/ui/box";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import { CHANNEL_TYPE } from "@/constants";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { channelListState } from "@/recoil/channelListState";
import { projectState } from "@/recoil/projectState";
import { generateGroupChannelTitle, getChannelType } from "@/utils";
import { renderChannelAvatar } from "@/utils/channelAvatar";
import { SelectedUser } from "../types/invite-flow";
import { SelectedUserChip } from "./SelectedUserChip";

interface AddToChatStageProps {
  selectedUsers: SelectedUser[];
  selectedChats: string[];
  onUserDeselect: (userId: string) => void;
  onChatSelectionChange: (chatIds: string[]) => void;
}

interface Chat {
  id: string;
  name: string;
  initials: string;
  coverUrl: string;
  channel: GroupChannel;
}

const styles = StyleSheet.create({
  privateBadge: {
    position: "absolute",
    left: 2,
    top: -4,
    zIndex: 10,
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tailwindColors.typography.gray,
    backgroundColor: tailwindColors.background.white,
    alignItems: "center",
    justifyContent: "center",
  },
});

const AddToChatStage: React.FC<AddToChatStageProps> = ({
  selectedUsers,
  onUserDeselect,
  selectedChats,
  onChatSelectionChange,
}) => {
  const { t } = useTranslation("project");
  const memberDefaultLabel = t("invite.memberDefault", {
    defaultValue: "Member (default)",
  });

  // Get current user
  const { data: currentUser } = useGetCurrentUser();
  const currentUserId =
    currentUser?.sendbird_user_id || currentUser?.user_uuid || "";

  // Get current project and channel list from shared state
  const project = useRecoilValue(projectState);
  const channels = useRecoilValue(channelListState);

  // Transform channels to chat format, filtering by current project's sendbirdChannelIds
  const existingChats: Chat[] = channels
    .filter((channel) => {
      const channelType = getChannelType(channel.data);
      // Only show group channels
      if (channelType !== CHANNEL_TYPE.GROUP) return false;

      // Filter by current project's channel IDs
      const projectChannelIds = project?.sendbirdChannelIds || [];
      return projectChannelIds.length > 0
        ? projectChannelIds.includes(channel.url)
        : false;
    })
    .map((channel, index) => ({
      id: channel.url,
      name: channel.name || `Channel ${index + 1}`,
      initials: channel.name
        ? channel.name.substring(0, 2).toUpperCase()
        : "CH",
      coverUrl: channel.coverUrl,
      channelType: channel.channelType,
      channel,
    }));

  const autoInviteChannelIdSet = useMemo(
    () => new Set(project?.autoInviteChannelIds || []),
    [project?.autoInviteChannelIds],
  );

  const publicChats = useMemo(
    () => existingChats.filter((chat) => autoInviteChannelIdSet.has(chat.id)),
    [existingChats, autoInviteChannelIdSet],
  );

  const privateChats = useMemo(
    () => existingChats.filter((chat) => !autoInviteChannelIdSet.has(chat.id)),
    [existingChats, autoInviteChannelIdSet],
  );

  // Public chats are always auto-added and should never be user-selectable.
  useEffect(() => {
    const privateSelectedChats = selectedChats.filter(
      (chatId) => !autoInviteChannelIdSet.has(chatId),
    );
    if (privateSelectedChats.length !== selectedChats.length) {
      onChatSelectionChange(privateSelectedChats);
    }
  }, [onChatSelectionChange, autoInviteChannelIdSet, selectedChats]);

  const toggleChatSelection = (chatId: string) => {
    onChatSelectionChange(
      selectedChats.includes(chatId)
        ? selectedChats.filter((id) => id !== chatId)
        : [...selectedChats, chatId],
    );
  };

  const renderChatItem = (chat: Chat, isPublicChat: boolean) => {
    const isSelected = selectedChats.includes(chat.id);
    const headerTitle = generateGroupChannelTitle(
      chat.channel.members,
      chat.channel.memberCount,
      chat.channel.name,
      chat.channel.data,
      currentUserId,
    );
    const showSelectedState = isPublicChat || isSelected;

    return (
      <Pressable
        key={chat.id}
        onPress={() => {
          if (!isPublicChat) {
            toggleChatSelection(chat.id);
          }
        }}
        disabled={isPublicChat}
        className="flex-row items-center justify-between px-2 py-2 pr-5"
      >
        <Box className="flex-row items-center gap-3">
          <Box className="relative">
            {renderChannelAvatar(chat.channel, currentUserId)}
            {!isPublicChat && (
              <Box style={styles.privateBadge}>
                <Lock size={12} color={tailwindColors.typography.gray} />
              </Box>
            )}
          </Box>
          <Box className="flex-1 pr-2">
            <Text
              className="font-medium text-[15px] text-gray-900"
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {headerTitle}
            </Text>
          </Box>
        </Box>
        <Box
          className={`w-5 h-5 rounded-full border-2 items-center justify-center ${
            showSelectedState
              ? isPublicChat
                ? "bg-gray-400 border-gray-400"
                : "bg-blue-500 border-blue-500"
              : "border-gray-300"
          }`}
        >
          {showSelectedState && (
            <Feather name="check" size={12} color="white" />
          )}
        </Box>
      </Pressable>
    );
  };

  return (
    <ScrollView className="flex-1 p-6" showsVerticalScrollIndicator={true}>
      {/* Selected Users */}

      <VStack className="mb-6">
        <Text className="text-lg font-semibold mb-2">
          {t("invite.invitees")}
        </Text>
        <Box className="bg-white rounded-lg p-4 border border-secondary-300">
          {selectedUsers.length > 0 && (
            <View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={true}
                contentContainerStyle={{ paddingHorizontal: 0 }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    width: Math.max(
                      Math.ceil(selectedUsers.length / 2) * 200,
                      400,
                    ),
                    minWidth: 400,
                  }}
                >
                  {selectedUsers.map((user, index) => (
                    <View
                      key={user.id}
                      style={{
                        paddingHorizontal: 4,
                        paddingVertical: 2,
                        marginBottom: 4,
                      }}
                    >
                      <SelectedUserChip
                        user={user}
                        onUserDeselect={onUserDeselect}
                      />
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          )}
        </Box>
      </VStack>

      {/* Add to chats Section */}
      <VStack className="mb-6">
        <Text className="text-lg font-semibold mb-2">
          {t("invite.addToChats")}
        </Text>
        <Text className="text-sm font-semibold text-gray-500 mb-1">
          {t("invite.publicChats")}
        </Text>
        <Text className="text-xs text-gray-500 mb-3">
          {t("invite.publicChatsDescription")}
        </Text>
        <Box className="bg-white rounded-lg p-2 border border-gray-200 mb-4">
          {publicChats.length > 0 ? (
            publicChats.map((chat, index) => (
              <Fragment key={chat.id}>
                {renderChatItem(chat, true)}
                {index < publicChats.length - 1 && (
                  <Box className="h-px bg-gray-200" />
                )}
              </Fragment>
            ))
          ) : (
            <Text className="text-center text-gray-500 py-4">
              {t("invite.noChatsAvailable")}
            </Text>
          )}
        </Box>

        <Text className="text-sm font-semibold text-gray-500 mb-1">
          {t("invite.privateChats")}
        </Text>
        <Text className="text-xs text-gray-500 mb-3">
          {t("invite.privateChatsDescription")}
        </Text>
        <Box className="bg-white rounded-lg p-2 border border-gray-200">
          {privateChats.length > 0 ? (
            privateChats.map((chat, index) => (
              <Fragment key={chat.id}>
                {renderChatItem(chat, false)}
                {index < privateChats.length - 1 && (
                  <Box className="h-px bg-gray-200" />
                )}
              </Fragment>
            ))
          ) : (
            <Text className="text-center text-gray-500 py-4">
              {t("invite.noChatsAvailable")}
            </Text>
          )}
        </Box>
      </VStack>

      <VStack className="mb-6">
        <Text className="text-sm font-semibold text-gray-500 mb-2">
          {t("invite.userAccess")}
        </Text>
        <PopoverInput
          disabled
          label={memberDefaultLabel}
          renderLabel={(sourceRef) => (
            <Pressable ref={sourceRef as any} className="w-full" disabled>
              <View className="bg-gray-100 border border-gray-300 rounded-lg px-3 py-2">
                <View className="flex-row items-center justify-between">
                  <Text className="text-gray-500">{memberDefaultLabel}</Text>
                  <Entypo
                    name="chevron-small-down"
                    size={24}
                    color={tailwindColors.typography.gray}
                  />
                </View>
              </View>
            </Pressable>
          )}
          options={[
            {
              label: memberDefaultLabel,
              value: "member",
              onPress: () => undefined,
            },
          ]}
          activeValue="member"
        />
      </VStack>
    </ScrollView>
  );
};

export default AddToChatStage;
