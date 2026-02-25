import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { channelListState } from "@/recoil/channelListState";
import { draftChannelsState } from "@/recoil/draftState";
import { languageState } from "@/recoil/languageAtom";
import { generateGroupChannelTitle } from "@/utils";
import { renderChannelAvatar } from "@/utils/channelAvatar";
import DraftManager from "@/utils/draftManager";
import { tailwindColors } from "@/constants/Colors";
import { GroupChannel } from "@sendbird/chat/groupChannel";
import { Avatar } from "@sendbird/uikit-react-native-foundation";
import {
  getMessageType,
  isVoiceMessage,
  SendbirdFileMessage,
} from "@sendbird/uikit-utils";
import { Lock } from "lucide-react-native";
import moment from "moment";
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
    return renderChannelAvatar(channel, userId);
  };

  return (
    <HStack className="gap-3 items-center overflow-hidden">
      <Box className="relative">
        {renderAvatar()}
        {isPrivateGroup && (
          <Box style={styles.privateBadge}>
            <Lock size={12} color={tailwindColors.typography.gray} />
          </Box>
        )}
      </Box>

      <VStack className="flex-1">
        <HStack className="flex-1 items-start">
          <Box className="flex-1 gap-2">
            <Box className="flex-1 pr-2">
              <Text
                size="lg"
                className="text-primary-500 font-semibold w-full flex-1"
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {headerTitle}
              </Text>
            </Box>
            {draftText && draftText.trim() ? (
              <Text
                className="text-primary-200 w-full flex-1 max-w-[100%]"
                isTruncated={true}
                numberOfLines={2}
              >
                {draftText}
              </Text>
            ) : lastMessage ? (
              <HStack className="items-center gap-1 flex-1">
                {(() => {
                  const lastMsg = channel?.lastMessage;
                  const senderName =
                    lastMsg &&
                    (lastMsg.isUserMessage() || lastMsg.isFileMessage())
                      ? lastMsg.sender?.userId === userId
                        ? "You"
                        : lastMsg.sender?.nickname
                      : undefined;

                  // Check if last message is a voice message or image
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
                    // SOURCE OF TRUTH: Remove file extension from display name
                    // File names include extensions (e.g., "🎤 Voice Message (0:03).m4a")
                    // but we remove them here for cleaner display in chat previews and notifications
                    const messageName = fileMsg.name || fileMsg.message || "";
                    // Remove file extension if present (matches .ext at end of string)
                    const displayName = messageName.replace(/\.[^.]+$/, "");

                    return (
                      <HStack className="items-center gap-1 flex-1">
                        <Text
                          className="text-primary-200 flex-shrink-0"
                          isTruncated={false}
                        >
                          {senderName ? `${senderName}: ` : ""}
                        </Text>
                        <Text
                          className="text-primary-200 flex-1 max-w-[100%]"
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
                      className="text-primary-200 w-full flex-1 max-w-[100%]"
                      isTruncated={true}
                      numberOfLines={2}
                    >
                      {senderName
                        ? `${senderName}: ${lastMessage}`
                        : lastMessage}
                    </Text>
                  );
                })()}
              </HStack>
            ) : (
              <Text
                className="text-primary-200 w-full flex-1 max-w-[100%]"
                isTruncated={true}
                numberOfLines={2}
              >
                No messages yet
              </Text>
            )}
          </Box>
          <VStack className="justify-start items-end gap-2">
            <Text className="text-primary-200">
              {moment(channel.lastMessage?.createdAt).format("hh:mm A")}
            </Text>
            {draftText && draftText.trim() ? (
              <Box className="rounded-full px-2 py-0.5 bg-info-0">
                <Text className="text-info-500" size="md">
                  Draft
                </Text>
              </Box>
            ) : (
              !!channel.unreadMessageCount && (
                <Box className="rounded-full w-[22] h-[22] bg-tertiary-0 justify-center items-center">
                  <Text className=" color-typography-white" size="sm">
                    {channel.unreadMessageCount}
                  </Text>
                </Box>
              )
            )}
          </VStack>
        </HStack>
        <Divider className="mt-4" />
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
