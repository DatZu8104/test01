import type { Pin } from "@/api/keyplans";
import type { JiraCustomField } from "@/api/task";
import { getTaskById, isTaskDone } from "@/api/task";
import type { User } from "@/hooks/useGetUsers";
import { jsonParseWithFallback } from "@/utils";
import { useQuery } from "@tanstack/react-query";
import classNames from "classnames";
import {
  format,
  formatDistanceToNow,
  isThisMonth,
  isThisWeek,
  isToday,
  isYesterday,
} from "date-fns";
import { Image } from "expo-image";
import { Calendar, Camera, CircleCheck, UserRound } from "lucide-react-native";
import { useState } from "react";
import {
  ActivityIndicator,
  Image as RNImage,
  TouchableOpacity,
  View,
} from "react-native";
import * as Progress from "react-native-progress";
import AudioPlayer from "./AudioPlayer";
import CustomCheckBox from "./CustomCheckBox";
import CustomImagePreviewModal from "./CustomImagePreviewModal";
import type { TaskProps } from "./Task";
import { Box } from "./ui/box";
import { Card } from "./ui/card";
import { HStack } from "./ui/hstack";
import { Icon } from "./ui/icon";
import { Text } from "./ui/text";
import { VStack } from "./ui/vstack";

import { isMyMessage } from "@sendbird/uikit-utils";

import {
  Popover,
  PopoverBackdrop,
  PopoverBody,
  PopoverContent,
} from "@/components/ui/popover";
import useMessageTranslation from "@/hooks/useMessageTranslation";
import useTaskCompletionHelpers from "@/hooks/useTaskCompletionHelpers";
import { languageState } from "@/recoil/languageAtom";
import { ReactionAddons, useSendbirdChat } from "@sendbird/uikit-react-native";
import { useTranslation } from "react-i18next";
import { useRecoilValue } from "recoil";
import CustomAvatar from "./CustomAvatar";
import TranslateButtonAnimated from "./TranslateButtonAnimated";

const formatRelativeDate = (date: Date) => {
  const absoluteDate = format(date, "d/MM/yyyy");

  if (isToday(date)) {
    return `Today (${absoluteDate})`;
  }
  if (isYesterday(date)) {
    return `Yesterday (${absoluteDate})`;
  }
  if (isThisWeek(date)) {
    return `${format(date, "EEEE")} (${absoluteDate})`;
  }
  if (isThisMonth(date)) {
    const relativeTerm = formatDistanceToNow(date, { addSuffix: true });
    return `${relativeTerm} (${absoluteDate})`;
  }
  return absoluteDate;
};

const TaskInChat = ({
  id,
  onPress,
  projectId,
  users,
  completeTask,
  jiraCustomField,
  taskName,
  messageText,
  channel,
  message,
  isInAudioMessage = false,
  triggerTranslateId,
  onTranslateTriggered,
  onTranslationStateChange,
}: {
  id: string;
  onPress: TaskProps["onPress"];
  projectId: string;
  users: User[];
  completeTask: (task: any) => void;
  jiraCustomField: JiraCustomField;
  taskName?: string;
  messageText?: string;
  channel?: any;
  message?: any;
  isInAudioMessage?: boolean;
  triggerTranslateId?: string | null;
  onTranslateTriggered?: () => void;
  onTranslationStateChange?: (messageId: string, isTranslated: boolean) => void;
}) => {
  const { t } = useTranslation("chat");
  const { data, isLoading } = useQuery({
    queryKey: ["getTasksByJql", id],
    queryFn: () => getTaskById(id),
  });
  const { openImagePicker, transitionTaskMutation, isTransitioningTask } =
    useTaskCompletionHelpers(true, id);
  const { currentUser } = useSendbirdChat();
  const currentUserId = currentUser?.userId;
  const isMyMsg = isMyMessage(message, currentUserId);

  const { messageLanguage, secondLanguage } = useRecoilValue(languageState);
  const channelId = channel?.url || "";
  const messageId = message?.messageId?.toString() || "";

  // Use the shared translation hook for messageText
  const {
    shouldShowTranslateButton,
    isPending: isTranslating,
    handleTranslate,
    differentTranslation,
    shouldShowTranslationUI,
    showTranslation,
  } = useMessageTranslation({
    text: messageText || "",
    messageId,
    channelId,
    isMyMessage: isMyMsg,
    firstLanguage: messageLanguage || "en",
    secondLanguage: secondLanguage || "en",
    triggerTranslateId,
    onTranslateTriggered,
    onTranslationStateChange,
    enabled: !!messageText && !!message, // Only enable if messageText and message exist
  });

  // Check if message was edited by user (isEdited: true in data)
  const isEdited = (() => {
    try {
      const data = message?.data ? JSON.parse(message.data) : {};
      return data.isEdited === true;
    } catch {
      return false;
    }
  })();

  // Check if this task has an image (from camera photo with caption or from create-edit-todo)
  const messageData = jsonParseWithFallback(message?.data, {}) as Record<
    string,
    unknown
  >;
  // Priority: S3 URLs > originalMessageInfo URLs > local file URI
  const fileData = messageData?.file as
    | { uri?: string; name?: string; type?: string }
    | undefined;
  const originalMessageInfo = messageData?.originalMessageInfo as
    | { thumbnail_url?: string; photo_url?: string }
    | undefined;
  const imageUrl = (messageData?.thumbnail_url ||
    messageData?.photo_url ||
    originalMessageInfo?.thumbnail_url ||
    originalMessageInfo?.photo_url ||
    fileData?.uri) as string | undefined;
  const hasImage = !!imageUrl;
  // Check if this task has a pin (from camera photo with pin)
  const pinData = messageData?.pin as Pin | undefined;
  const hasPin = !!pinData;
  // Check if this task has a voice file (from camera photo with voice caption)
  const voiceFile = messageData?.voiceFile as
    | {
        url?: string;
        uri?: string;
        object_key?: string;
        durationMillis?: number;
      }
    | undefined;
  const voiceFileUri = voiceFile?.url || voiceFile?.uri;
  const hasVoiceFile = !!voiceFileUri;
  // Track if we have object_key but no S3 URLs (image still processing)
  const objectKey = (messageData?.object_key || messageData?.s3ObjectKey) as
    | string
    | undefined;
  const isImageProcessing =
    !!objectKey &&
    !messageData?.thumbnail_url &&
    !messageData?.photo_url &&
    !!fileData?.uri;

  // State for image preview modal
  const [isImagePreviewOpen, setIsImagePreviewOpen] = useState(false);

  const isDeleted = !data;

  if (isLoading || isTransitioningTask) {
    return (
      <Box className="w-full p-1">
        <Card
          className={classNames(
            "rounded-b-xl bg-white border border-gray-300 flex justify-center items-center",
            {
              "min-w-[240]": !isInAudioMessage,
            },
          )}
        >
          <Progress.Circle size={30} borderWidth={3} indeterminate={true} />
        </Card>
      </Box>
    );
  }

  if (isDeleted) {
    return (
      <VStack className="w-full">
        {/* Display image if present (for camera photos with caption) */}
        {hasImage && (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setIsImagePreviewOpen(true)}
          >
            <View className="w-full max-w-[300px] rounded-t-[19px] overflow-hidden bg-[#f0f0f0] relative">
              <Image
                source={{ uri: imageUrl }}
                className="w-full aspect-square"
                contentFit="cover"
              />
              {/* Pin overlay for images with location pins */}
              {hasPin && (
                <View
                  className="absolute right-2 bottom-2 w-[60px] h-[60px]"
                  pointerEvents="none"
                >
                  <RNImage
                    source={require("@/assets/images/pin.png")}
                    className="w-full h-full"
                  />
                </View>
              )}
              {/* Loading overlay while image is being processed on S3 */}
              {isImageProcessing && (
                <View
                  className="absolute inset-0 bg-black/30 justify-center items-center"
                  pointerEvents="none"
                >
                  <View className="w-9 h-9 rounded-full bg-white justify-center items-center">
                    <ActivityIndicator size="small" color="#0DA6F2" />
                  </View>
                </View>
              )}
            </View>
          </TouchableOpacity>
        )}
        {/* Image Preview Modal for deleted task */}
        {isImagePreviewOpen && imageUrl && (
          <CustomImagePreviewModal
            imageUri={imageUrl}
            onClose={() => setIsImagePreviewOpen(false)}
            pin={pinData}
            channel={channel}
            showPinButton={false}
            senderName={message?.sender?.nickname}
            timestamp={message?.createdAt}
          />
        )}
        {messageText && (
          <Box
            className={classNames("p-3 border-b-warning-600 w-full", {
              "rounded-t-[19px]": !hasImage,
              "bg-[#C7EBFC]": isMyMsg,
              "bg-[#EEEEEE]": !isMyMsg,
            })}
          >
            <Text className="text-[#000000E0] text-[16px] font-[400]">
              {messageText}
              {isEdited && t("channelMessage.editedPostfix", " (edited)")}
            </Text>
            {/* Voice playback if voice file exists */}
            {hasVoiceFile && (
              <Box className="mt-2">
                <Box className="h-[1px] bg-[#00000020] my-1" />
                <AudioPlayer audioUrl={voiceFileUri} />
              </Box>
            )}
          </Box>
        )}
        <Card
          className={classNames(
            "rounded-b-xl bg-white border border-gray-300 border-b-4 border-b-warning-600 pt-2",
            {
              "min-w-[240]": !isInAudioMessage,
            },
          )}
        >
          <HStack className="flex justify-start items-center gap-4">
            <VStack className="flex-1 gap-2">
              <Box className="w-full flex flex-row items-center gap-2 mt-3 mb-1 border-b border-b-gray-300 pb-2">
                <Text
                  numberOfLines={1}
                  className="text-typography-800 font-medium text-base max-w-[180]"
                  isTruncated
                  size="sm"
                >
                  Task Deleted
                </Text>
              </Box>
              <Box className="w-full flex flex-row items-center gap-2 ">
                <Text
                  numberOfLines={1}
                  className="text-typography-800  text-base max-w-[180] line-through font-light"
                  isTruncated
                  size="sm"
                >
                  {`"${taskName}"`}
                </Text>
              </Box>
            </VStack>
          </HStack>
        </Card>
      </VStack>
    );
  }

  const isCompleted = isTaskDone(data);

  const assigneeId = jiraCustomField?.externalAssigneeUserId
    ? data.fields[jiraCustomField.externalAssigneeUserId]
    : undefined;

  const assignee = users?.find(
    (user: any) => user.id === assigneeId?.replace("external_assignee:", ""),
  );

  return (
    <VStack className="w-full">
      {/* Display image if present (for camera photos with caption that created this task) */}
      {hasImage && (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => setIsImagePreviewOpen(true)}
        >
          <View className="w-full max-w-[300px] rounded-t-[19px] overflow-hidden bg-[#f0f0f0] relative">
            <Image
              source={{ uri: imageUrl }}
              className="w-full aspect-square"
              contentFit="cover"
            />
            {/* Pin overlay for images with location pins */}
            {hasPin && (
              <View
                className="absolute right-2 bottom-2 w-[60px] h-[60px]"
                pointerEvents="none"
              >
                <RNImage
                  source={require("@/assets/images/pin.png")}
                  className="w-full h-full"
                />
              </View>
            )}
            {/* Loading overlay while image is being processed on S3 */}
            {isImageProcessing && (
              <View
                className="absolute inset-0 bg-black/30 justify-center items-center"
                pointerEvents="none"
              >
                <View className="w-9 h-9 rounded-full bg-white justify-center items-center">
                  <ActivityIndicator size="small" color="#0DA6F2" />
                </View>
              </View>
            )}
          </View>
        </TouchableOpacity>
      )}
      {/* Image Preview Modal */}
      {isImagePreviewOpen && imageUrl && (
        <CustomImagePreviewModal
          imageUri={imageUrl}
          onClose={() => setIsImagePreviewOpen(false)}
          pin={pinData}
          channel={channel}
          showPinButton={!!channel}
          senderName={message?.sender?.nickname}
          timestamp={message?.createdAt}
        />
      )}
      {messageText && (
        <Box
          className={classNames(
            "p-3 gap-y-2 pb-2 relative border-b-warning-600",
            {
              "rounded-t-[19px]": !hasImage,
              "bg-[#C7EBFC]": isMyMsg,
              "bg-[#EEEEEE]": !isMyMsg,
            },
          )}
        >
          <Text
            className={classNames("font-[400]", {
              "text-[#000000E0] text-[16px]": !showTranslation,
              "text-[#00000080] text-[12px]": showTranslation,
            })}
          >
            {messageText}
            {isEdited && t("channelMessage.editedPostfix", " (edited)")}
          </Text>

          {/* Translation Display */}
          {shouldShowTranslationUI && differentTranslation && (
            <Box className="flex-col">
              <Box className="h-[1px] bg-[#00000020] my-1 w-full" />
              <Text className="text-[#000000E0] text-[16px] font-[400]">
                {differentTranslation}
              </Text>
            </Box>
          )}

          {/* Translate Button */}
          {shouldShowTranslateButton && (
            <TranslateButtonAnimated
              onPress={handleTranslate}
              translateText={t("channelMessage.translate")}
            />
          )}

          {/* Loading Indicator */}
          {isTranslating && (
            <Box className="flex-col">
              <Box className="h-[1px] bg-[#00000020] my-1 w-full" />
              <Box className="flex-row items-center justify-center gap-2">
                <ActivityIndicator size="small" color="#000000E0" />
              </Box>
            </Box>
          )}

          {/* Voice playback if voice file exists */}
          {hasVoiceFile && (
            <Box className="mt-2">
              <Box className="h-[1px] bg-[#00000020] my-1" />
              <AudioPlayer audioUrl={voiceFileUri} />
            </Box>
          )}
        </Box>
      )}
      <Popover
        placement="top left"
        size="md"
        trigger={(triggerProps) => {
          return (
            <TouchableOpacity
              className="w-full"
              onPress={() => onPress?.(data)}
              onLongPress={() => {
                triggerProps.onPress();
              }}
            >
              <Card
                className={classNames(
                  "rounded-b-xl rounded-t-none bg-white border border-gray-300 border-b-4 border-b-warning-600",
                  {
                    "min-w-[240]": !isInAudioMessage,
                  },
                )}
              >
                <HStack className="flex justify-start items-center gap-4">
                  <VStack className="flex-1 gap-2">
                    <Box className="w-full flex flex-row items-center gap-2 mt-3 mb-1 border-b border-b-gray-300 pb-2">
                      <TouchableOpacity
                        {...triggerProps}
                        disabled={isTransitioningTask || isCompleted}
                      >
                        <CustomCheckBox active={isCompleted} />
                      </TouchableOpacity>
                      <Text
                        numberOfLines={1}
                        className={classNames(
                          "text-typography-800 font-medium text-base max-w-[180]",
                          isCompleted &&
                            "line-through font-semibold text-[#8c8c8c] text-[16px]",
                        )}
                        isTruncated
                        size="sm"
                      >
                        {data.fields?.summary || taskName}
                      </Text>
                    </Box>
                    <HStack className="justify-between gap-2 flex-col">
                      <HStack className="gap-2 items-center overflow-hidden">
                        <Icon
                          as={UserRound}
                          size="xl"
                          className="color-typography-500"
                        />
                        {assignee && (
                          <Box className="gap-2 items-center flex flex-row border border-gray-200 bg-gray-100 p-2 rounded-full">
                            <CustomAvatar
                              size="xs"
                              profileUrl={assignee?.sendbirdUser?.profile_url}
                              userName={assignee?.sendbirdUser.nickname}
                            />
                            <Text
                              className="text-typography-500"
                              numberOfLines={1}
                              ellipsizeMode="tail"
                              style={{
                                maxWidth: 140,
                              }}
                            >
                              {assignee?.sendbirdUser.nickname}
                            </Text>
                          </Box>
                        )}
                      </HStack>
                      <HStack className="gap-1 items-center">
                        <Icon
                          as={Calendar}
                          size="xl"
                          className="color-typography-500"
                        />
                        {data.fields?.duedate && (
                          <Text
                            size="md"
                            className={classNames("color-typography-500")}
                          >
                            {formatRelativeDate(new Date(data.fields?.duedate))}
                          </Text>
                        )}
                      </HStack>
                    </HStack>
                  </VStack>
                </HStack>
              </Card>
              {/* Add reactions support */}
              {channel && message && !isInAudioMessage && (
                <ReactionAddons.Message channel={channel} message={message} />
              )}
            </TouchableOpacity>
          );
        }}
      >
        <PopoverBackdrop />
        <PopoverContent className="bg-white mb-8 shadow-md">
          <PopoverBody className="bg-white">
            <Box className="gap-4 bg-white">
              <TouchableOpacity
                onPress={openImagePicker}
                disabled={isCompleted}
              >
                <Box className="flex-row items-center gap-2">
                  <Icon as={Camera} size="xl" />
                  <Text size="md">Add completion photo?</Text>
                </Box>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => transitionTaskMutation({ taskId: id })}
                disabled={isCompleted}
              >
                <Box className="flex-row items-center gap-2">
                  <Icon as={CircleCheck} size="xl" />
                  <Text size="md">Just mark completed</Text>
                </Box>
              </TouchableOpacity>
            </Box>
          </PopoverBody>
        </PopoverContent>
      </Popover>
    </VStack>
  );
};

export default TaskInChat;
