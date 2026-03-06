import { tailwindColors } from "@/constants/Colors";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { channelListState } from "@/recoil/channelListState";
import { draftChannelsState } from "@/recoil/draftState";
import { languageState } from "@/recoil/languageAtom";
import { generateGroupChannelTitle } from "@/utils";
import { renderChannelAvatar } from "@/utils/channelAvatar";
import DraftManager from "@/utils/draftManager";
import { formatMessageTimestamp } from "@/utils/formatMessageTimestamp";
import { Ionicons } from "@expo/vector-icons";
import type { GroupChannel } from "@sendbird/chat/groupChannel";
import { Avatar } from "@sendbird/uikit-react-native-foundation";
import type { SendbirdFileMessage } from "@sendbird/uikit-utils";
import { getMessageType, isVoiceMessage } from "@sendbird/uikit-utils";
import { useEffect, useMemo } from "react";
import { StyleSheet, TouchableOpacity } from "react-native";
import { useRecoilValue, useSetRecoilState } from "recoil";
import { Box } from "./ui/box";
import { Card } from "./ui/card";
import { Divider } from "./ui/divider";
import { Heading } from "./ui/heading";
import { HStack } from "./ui/hstack";
import { Text } from "./ui/text";
import { VStack } from "./ui/vstack";

const styles = StyleSheet.create({
  publicBadge: {
    position: "relative",
    zIndex: 10,
    width: 18,
    height: 18,
    borderRadius: 999,
    // borderWidth: 2,
    borderColor: tailwindColors.background.white,
    backgroundColor: tailwindColors.badge.goldBadge,
    alignItems: "center",
    justifyContent: "center",
  },
  publicBadgeContainer: {
    position: "absolute",
    left: -2,
    // top: -6,
    bottom: -4,
    zIndex: 10,
    width: 22,
    height: 22,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: tailwindColors.background.white,
  },
});

type Props = {
  onPress?: () => void;
  channel: GroupChannel;
  userId: string;
  messageLanguage: string;
  isPrivateGroup?: boolean;
};

export const ChatPreview = ({
  channel,
  userId,
  messageLanguage,
  isPrivateGroup = false,
}: Props) => {
  const headerTitle = generateGroupChannelTitle(
    channel.members,
    channel.memberCount,
    channel.name,
    channel.data,
    userId,
    channel.cachedMetaData,
  );

  const lastMessageContent = channel?.lastMessage?.message;
  const lastMessageTranslation = (channel?.lastMessage as any)?.translations?.[
    messageLanguage
  ];

  const lastMessage = lastMessageTranslation
    ? lastMessageTranslation
    : lastMessageContent;
  const setChannelList = useSetRecoilState(channelListState);

  // Check if channel has a draft and get the draft text
  // draftChannels is used as a dependency to trigger re-render when drafts change
  const draftChannels = useRecoilValue(draftChannelsState);
  const draftText = useMemo(
    () => DraftManager.load(channel.url),
    [channel.url, draftChannels],
  );

  useEffect(() => {
    setChannelList((prev) => {
      const exists = prev.some((ch) => ch.url === channel.url);
      if (!exists) {
        return [...prev, channel];
      }
      return prev;
    });
  }, [channel.url]);

  const renderAvatar = () => {
    return renderChannelAvatar(channel, userId, "lg");
  };

  return (
    <HStack className="gap-3 items-center overflow-hidden">
      <Box className="relative">
        {renderAvatar()}
        {isPrivateGroup || (
          <Box style={styles.publicBadgeContainer}>
            <Box style={styles.publicBadge}>
              <Ionicons
                name="megaphone"
                size={12}
                color={tailwindColors.background.white}
              />
            </Box>
          </Box>
        )}
      </Box>

      <VStack className="flex-1 overflow-hidden">
        {/* Row 1: title + timestamp */}
        <HStack className="items-center justify-between">
          <Text
            size="lg"
            className="text-primary-500 flex-1 pr-2 max-w-[80%]"
            style={{ fontFamily: "GeistSemiBold" }}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {headerTitle}
          </Text>
          <Text className="text-primary-50 font-normal" size="md">
            {formatMessageTimestamp(channel.lastMessage?.createdAt)}
          </Text>
        </HStack>

        {/* Row 2: last message + badge */}
        <HStack className="items-start mt-0">
          {/*
            Phantom text sets the container height to exactly 2 lines using real
            font metrics, so it scales automatically with the user's font size.
            The actual message content overlays it via absolute positioning.
          */}
          <Box
            className="flex-1 overflow-hidden"
            style={{ position: "relative" }}
          >
            <Text
              className="text-primary-50"
              numberOfLines={2}
              style={{ opacity: 0 }}
              accessibilityElementsHidden={true}
              importantForAccessibility="no-hide-descendants"
            >
              {"\u00A0\n\u00A0"}
            </Text>
            <Box style={{ position: "absolute", top: 0, left: 0, right: 0 }}>
              {draftText && draftText.trim() ? (
                <Text
                  className="text-primary-50 font-normal w-full max-w-[100%]"
                  isTruncated={true}
                  numberOfLines={2}
                >
                  {draftText}
                </Text>
              ) : lastMessage ? (
                (() => {
                  const lastMsg = channel?.lastMessage;
                  const senderName =
                    lastMsg &&
                    (lastMsg.isUserMessage() || lastMsg.isFileMessage())
                      ? lastMsg.sender?.userId === userId
                        ? "You"
                        : lastMsg.sender?.nickname
                      : undefined;

                  const isVoice = lastMsg ? isVoiceMessage(lastMsg) : false;
                  const isImage =
                    lastMsg && lastMsg.isFileMessage()
                      ? getMessageType(lastMsg) === "file.image"
                      : false;

                  if (
                    (isVoice || isImage) &&
                    lastMsg &&
                    lastMsg.isFileMessage()
                  ) {
                    const fileMsg = lastMsg as SendbirdFileMessage;
                    const messageName = fileMsg.name || fileMsg.message || "";
                    const displayName = messageName.replace(/\.[^.]+$/, "");

                    return (
                      <HStack className="items-center gap-1 flex-1">
                        <Text
                          className="text-primary-50 font-normal flex-shrink-0"
                          isTruncated={false}
                        >
                          {senderName ? `${senderName}: ` : ""}
                        </Text>
                        <Text
                          className="text-primary-50 font-normal flex-1 max-w-[95%]"
                          isTruncated={true}
                          numberOfLines={2}
                        >
                          {displayName}
                        </Text>
                      </HStack>
                    );
                  }

                  return (
                    <Text
                      className="text-primary-50 font-normal w-full max-w-[95%]"
                      isTruncated={true}
                      numberOfLines={2}
                    >
                      {senderName
                        ? `${senderName}: ${lastMessage}`
                        : lastMessage}
                    </Text>
                  );
                })()
              ) : (
                <Text
                  className="text-primary-50 font-normal w-full max-w-[95%]"
                  isTruncated={true}
                  numberOfLines={2}
                >
                  No messages yet
                </Text>
              )}
            </Box>
          </Box>
          <Box className="ml-2">
            {draftText && draftText.trim() ? (
              <Box className="rounded-full px-2 py-0.5 bg-info-0">
                <Text className="text-info-500" size="md">
                  Draft
                </Text>
              </Box>
            ) : (
              !!channel.unreadMessageCount && (
                <Box className="rounded-full w-[22] h-[22] bg-tertiary-0 justify-center items-center">
                  <Text className="color-typography-white" size="sm">
                    {channel.unreadMessageCount}
                  </Text>
                </Box>
              )
            )}
          </Box>
        </HStack>

        <Divider
          className="mt-3"
          style={{ backgroundColor: "#E7E6E6", height: 1 }}
        />
      </VStack>
    </HStack>
  );
};

const ChannelPreview = ({ onPress, channel }: Props) => {
  const { data: currentUser } = useGetCurrentUser();
  const currentUserId =
    currentUser?.sendbird_user_id || currentUser?.user_uuid || "";
  const { messageLanguage } = useRecoilValue(languageState);

  return (
    <TouchableOpacity onPress={onPress} className="mt-4">
      <Card
        variant="outline"
        className="rounded-[24px] border-[1.5px] border-gray-200"
      >
        <HStack className="gap-4 items-center overflow-hidden">
          {(channel.cachedMetaData as any)?.project_avatar ? (
            <Avatar uri={(channel.cachedMetaData as any)?.project_avatar} />
          ) : (
            <Avatar />
          )}
          <Heading
            numberOfLines={1}
            isTruncated
            className="text-2xl font-bold max-w-[90%]"
          >
            {(channel.cachedMetaData as any)?.project_name || "Project"}
          </Heading>
        </HStack>
        <Divider className="my-4" />
        <ChatPreview
          channel={channel}
          userId={currentUserId}
          messageLanguage={messageLanguage ?? "en"}
        />
      </Card>
    </TouchableOpacity>
  );
};

export default ChannelPreview;
