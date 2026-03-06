import type { Pin } from "@/api/keyplans";
import Logger from "@/api/Logger";
import type { Issue } from "@/api/task";
import { useGetJiraCustomField } from "@/hooks/react-query/useGetJiraCustomField";
import { ReactionAddons } from "@/local_packages/uikit-react-native/src";
import { isMyMessage } from "@/local_packages/uikit-utils/src";
import { taskSuggestionCallbackState } from "@/recoil/taskSuggestionCallbackState";
import { useSendbirdChat } from "@sendbird/uikit-react-native";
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
import { Calendar, Check, UserRound, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Image as RNImage,
  TouchableOpacity,
  View,
} from "react-native";
import { useSetRecoilState } from "recoil";
import AudioPlayer from "./AudioPlayer";
import CustomCheckBox from "./CustomCheckBox";
import CustomImagePreviewModal from "./CustomImagePreviewModal";
import { Avatar, AvatarImage } from "./ui/avatar";
import { Box } from "./ui/box";
import { Card } from "./ui/card";
import { HStack } from "./ui/hstack";
import { Icon } from "./ui/icon";
import { Text } from "./ui/text";
import { VStack } from "./ui/vstack";

// Helper function to format dates with relative terms
const formatRelativeDate = (date: Date) => {
  const absoluteDate = format(date, "d/MM/yyyy");

  if (isToday(date)) {
    return `Today (${absoluteDate})`;
  }
  if (isYesterday(date)) {
    return `Yesterday (${absoluteDate})`;
  }
  if (isThisWeek(date)) {
    return `${format(date, "EEEE")} (${absoluteDate})`; // e.g., "Monday (3/02/2025)"
  }
  if (isThisMonth(date)) {
    const relativeTerm = formatDistanceToNow(date, { addSuffix: true });
    return `${relativeTerm} (${absoluteDate})`;
  }
  return absoluteDate;
};

const TaskSuggestion = ({
  createTask,
  dismiss,
  navigateToTask,
  suggestion,
  users,
  currentUser,
  messageText,
  channel,
  message,
  isInAudioMessage = false,
}: {
  createTask: (task: any) => Promise<Issue | null>;
  dismiss: () => void;
  navigateToTask: (task: any) => void;
  suggestion: any;
  users: any[];
  currentUser: string;
  messageText?: string;
  channel?: any;
  message?: any;
  isInAudioMessage?: boolean;
}) => {
  const { t } = useTranslation("project");
  const { t: tChat } = useTranslation("chat");
  const setTaskSuggestionCallback = useSetRecoilState(
    taskSuggestionCallbackState,
  );
  const task = suggestion?.task || {};

  const { currentUser: currentSendbirdUser } = useSendbirdChat();
  const isMyMsg = isMyMessage(message, currentSendbirdUser?.userId);

  // Check if message was edited by user (isEdited: true in data)
  const isEdited = (() => {
    try {
      const data = message?.data ? JSON.parse(message.data) : {};
      return data.isEdited === true;
    } catch {
      return false;
    }
  })();

  const { data: jiraCustomField } = useGetJiraCustomField(
    task?.project?.id || "",
  );
  const [isCreating, setIsCreating] = useState(false);

  const assigneeId = jiraCustomField?.externalAssigneeUserId
    ? task[jiraCustomField.externalAssigneeUserId]
    : undefined;

  const reporterId = jiraCustomField?.externalReporterUserId
    ? task[jiraCustomField.externalReporterUserId]
    : undefined;

  const assignee = users?.find(
    (user: any) => user.id === assigneeId?.replace("external_assignee:", ""),
  );
  const reporter = users?.find(
    (user: any) => user.id === reporterId?.replace("external_reporter:", ""),
  );
  // State for image preview modal
  const [isImagePreviewOpen, setIsImagePreviewOpen] = useState(false);

  if (reporter?.id !== currentUser) {
    return null;
  }

  // Check if this suggestion has an image (from camera photo with caption)
  const imageUrl = suggestion?.thumbnail_url || suggestion?.photo_url;
  console.log("SuggestionData: ", suggestion);

  const hasImage = !!imageUrl;
  // Check if this suggestion has a pin (from camera photo with pin)
  const pinData = suggestion?.pin as Pin | undefined;
  const hasPin = !!pinData;
  // Check if this suggestion has a voice file (from camera photo with voice caption)
  const voiceFileUri = suggestion?.voiceFileUri as string | undefined;
  const voiceDurationMillis = suggestion?.voiceDurationMillis as
    | number
    | undefined;
  const hasVoiceFile = !!voiceFileUri;

  return (
    <VStack className="w-full overflow-hidden">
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
            "p-3 border-b-warning-600 w-full self-stretch",
            {
              "rounded-t-[19px]": !hasImage,
              "bg-[#C7EBFC]": isMyMsg,
              "bg-[#EEEEEE]": !isMyMsg,
            },
          )}
          style={{ width: "100%" }}
        >
          <Text
            className="text-[#000000E0] text-[16px] font-[400]  w-full self-stretch"
            style={{ width: "100%" }}
          >
            {messageText}
            {isEdited && tChat("channelMessage.editedPostfix", " (edited)")}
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

      <TouchableOpacity
        onPress={() => {
          // Set callback before navigating to edit task
          // This ensures the callback is called when saving, even if task already has ID
          setTaskSuggestionCallback({
            createTask: (taskToCreate) => createTask(taskToCreate || task),
            task,
          });
          navigateToTask(task);
        }}
        disabled={isCreating}
      >
        <VStack className="w-full" style={{ overflow: "hidden" }}>
          <Card
            className={classNames(
              "rounded-b-xl rounded-t-none bg-white border border-gray-300 border-b-4 border-b-warning-600",
              {
                "min-w-[230px]": !isInAudioMessage,
              },
            )}
            style={{ width: "100%", maxWidth: "100%" }}
          >
            <HStack
              className="flex justify-between items-center gap-4"
              style={{ overflow: "hidden" }}
            >
              <TouchableOpacity
                className="bg-warning-600 rounded-full flex flex-row items-center gap-2 px-2 py-[2px]"
                style={{ flexShrink: 1, opacity: isCreating ? 0.7 : 1 }}
                onPress={async (e) => {
                  e?.stopPropagation?.();
                  setIsCreating(true);
                  try {
                    await createTask(task);
                  } catch (error) {
                    Logger.error("Failed to create task", error);
                    // Show error to user
                  } finally {
                    setIsCreating(false);
                  }
                }}
                disabled={isCreating}
              >
                {isCreating ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Icon
                    as={Check}
                    size="md"
                    className="color-typography-white"
                  />
                )}
                <Text className="text-white">
                  {isCreating ? t("task.creating") : t("task.createTask")}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                className="m-2"
                onPress={(e) => {
                  e?.stopPropagation?.();
                  dismiss();
                }}
                disabled={isCreating}
              >
                <Icon as={X} size="2xl" className="color-warning-600" />
              </TouchableOpacity>
            </HStack>
            <HStack
              className="flex justify-start items-center gap-4"
              style={{ overflow: "hidden" }}
            >
              <VStack className="flex-1 gap-2" style={{ minWidth: 0 }}>
                <Box
                  className="w-full flex flex-row items-center gap-2 mt-3 mb-1 border-b border-b-gray-300 pb-2"
                  style={{ overflow: "hidden", minWidth: 0 }}
                >
                  <CustomCheckBox active={false} />
                  <Text
                    numberOfLines={1}
                    className="color-typography-800 font-medium text-base"
                    isTruncated
                    size="sm"
                    style={{ flex: 1, minWidth: 0 }}
                  >
                    {task.summary}
                  </Text>
                </Box>
                <HStack className="justify-between gap-2 flex-col">
                  {assignee && (
                    <HStack className="gap-2 items-center">
                      <Icon
                        as={UserRound}
                        size="xl"
                        className="color-typography-500"
                      />
                      <Box
                        className="gap-2 items-center flex flex-row border border-gray-200 rounded-full bg-gray-100 pr-2"
                        style={{
                          flexShrink: 1,
                          minWidth: 0,
                          overflow: "hidden",
                        }}
                      >
                        <Avatar size="xs">
                          <AvatarImage
                            source={{
                              uri:
                                assignee.sendbirdUser?.profile_url ||
                                "https://avatar.iran.liara.run/public",
                            }}
                          />
                        </Avatar>
                        <Box style={{ flexShrink: 1, minWidth: 0 }}>
                          <Text
                            className="text-typography-500"
                            numberOfLines={1}
                            isTruncated
                          >
                            {assignee.userName}
                          </Text>
                        </Box>
                      </Box>
                    </HStack>
                  )}
                  <HStack className="gap-1 items-center">
                    <Icon
                      as={Calendar}
                      size="xl"
                      className="color-typography-500"
                    />
                    {task.duedate && (
                      <Text
                        size="md"
                        className={classNames("color-typography-500")}
                      >
                        {formatRelativeDate(new Date(task.duedate))}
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
        </VStack>
      </TouchableOpacity>
    </VStack>
  );
};

export default TaskSuggestion;
