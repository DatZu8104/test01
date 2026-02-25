import { router } from "expo-router";
import { useContext, useEffect, useRef, useState } from "react";

import type { Issue } from "@/api/task";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import useMessageTranslation from "@/hooks/useMessageTranslation";
import { ReactionAddons } from "@/local_packages/uikit-react-native/src";
import { GroupChannelContexts } from "@/local_packages/uikit-react-native/src/domain/groupChannel/module/moduleContext";
import { languageState } from "@/recoil/languageAtom";
import { jsonParseWithFallback } from "@/utils";
import {
  useLocalization,
  usePlatformService,
  useSendbirdChat,
} from "@sendbird/uikit-react-native";
import type { BottomSheetItem } from "@sendbird/uikit-react-native-foundation";
import {
  useAlert,
  useBottomSheet,
  useToast,
  useUIKitTheme,
} from "@sendbird/uikit-react-native-foundation";
import {
  isMyMessage,
  isVoiceMessage,
  SendbirdFileMessage,
  SendbirdUserMessage,
  shouldRenderReaction,
} from "@sendbird/uikit-utils";
import { ActivityIndicator, Animated, Pressable, View } from "react-native";

import classNames from "classnames";
import { useTranslation } from "react-i18next";
import { useRecoilValue } from "recoil";
import AudioPlayer from "./AudioPlayer";
import LoadingIndicator from "./LoadingIndicator";
import TaskInChat from "./TaskInChat";
import TaskSuggestion from "./TaskSuggestion";
import TranslateButtonAnimated from "./TranslateButtonAnimated";

interface AudioMessageRendererProps {
  message: SendbirdFileMessage | SendbirdUserMessage;
  fileMessage: SendbirdFileMessage;
  channel: any;
  users: any[];
  currentUser: string;
  projectId: string;
  jiraCustomField: any;
  focusedTask: any;
  setFocusedTask: (task: any) => void;
  setImage: (image: any) => void;
  completeTask: () => void;
  onCreateTask: (
    messageId: number,
    task: any,
    isSitewalk: boolean,
    originalMessageInfo: any,
    message: SendbirdFileMessage | SendbirdUserMessage,
  ) => Promise<Issue>;
  onTranslateMessage?: (
    message: SendbirdFileMessage | SendbirdUserMessage,
  ) => void;
  triggerTranslateId?: string | null;
  onTranslateTriggered?: () => void;
  onTranslationStateChange?: (messageId: string, isTranslated: boolean) => void;
  customType: string;
}

const AudioMessageRenderer = ({
  message,
  fileMessage,
  channel,
  users,
  currentUser,
  projectId,
  jiraCustomField,
  focusedTask,
  setFocusedTask,
  setImage,
  completeTask,
  onCreateTask,
  onTranslateMessage,
  triggerTranslateId,
  onTranslateTriggered,
  onTranslationStateChange,
  customType,
}: AudioMessageRendererProps) => {
  const { t } = useTranslation("chat");
  const { setMessageToReply } = useContext(GroupChannelContexts.Fragment);
  const { openSheet } = useBottomSheet();
  const { alert } = useAlert();
  const toast = useToast();
  const { STRINGS } = useLocalization();
  const { colors } = useUIKitTheme();
  const { clipboardService, fileService } = usePlatformService();
  const { sbOptions } = useSendbirdChat();
  const { messageLanguage, secondLanguage } = useRecoilValue(languageState);

  const audioData = jsonParseWithFallback(fileMessage.data, {});
  const transcript = audioData.transcript;
  const task = audioData.task; // Task suggestion object
  const taskId = audioData.taskId; // Created task ID (string)

  const isMyMsg = isMyMessage(message, currentUser);

  const isVoice = isVoiceMessage(fileMessage);
  const isProcessing = customType === "client_media_processing_audio";
  const fileName = fileMessage.name;
  const displayFileName = isVoice ? undefined : fileName;
  const configs = sbOptions.uikitWithAppInfo.groupChannel.channel;
  const enableReactions =
    channel.isGroupChannel() &&
    (channel.isSuper
      ? configs.enableReactionsSupergroup
      : configs.enableReactions);

  const channelId = channel?.url || "";
  const messageIdStr = message.messageId.toString();

  // Use the shared translation hook for transcript
  const {
    shouldShowTranslateButton,
    isPending,
    handleTranslate,
    differentTranslation,
    shouldShowTranslationUI,
    showTranslation,
    translationResult,
  } = useMessageTranslation({
    text: transcript || "",
    messageId: messageIdStr,
    channelId,
    isMyMessage: isMyMsg,
    firstLanguage: messageLanguage || "en",
    secondLanguage: secondLanguage || "en",
    triggerTranslateId,
    onTranslateTriggered,
    onTranslationStateChange,
    enabled: !!transcript, // Only enable if transcript exists
  });

  // Progress bar animation - shimmer effect (bar running from left to right)
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(isProcessing ? 1 : 0)).current;
  const prevIsProcessingRef = useRef(isProcessing);
  const loopAnimationRef = useRef<Animated.CompositeAnimation | null>(null);

  // Handle progress bar animation
  useEffect(() => {
    if (isProcessing) {
      // Stop any existing loop animation
      if (loopAnimationRef.current) {
        loopAnimationRef.current.stop();
      }

      // Ensure progress bar is visible
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();

      // Reset shimmer position to start
      shimmerAnim.setValue(0);

      // When processing: animate shimmer bar from left to right continuously
      // Use native driver for smooth animation (requires pixel values, not percentages)
      const loopAnim = Animated.loop(
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1200, // Slightly faster for smoother feel
          useNativeDriver: true, // Use native driver for smooth 60fps animation
        }),
        { iterations: -1 }, // Infinite loop
      );
      loopAnimationRef.current = loopAnim;
      loopAnim.start();
    } else if (prevIsProcessingRef.current) {
      // Stop loop animation
      if (loopAnimationRef.current) {
        loopAnimationRef.current.stop();
        loopAnimationRef.current = null;
      }

      // When processing completes: fade out
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => {
        // Reset shimmer after fade out
        shimmerAnim.setValue(0);
      });
    }

    prevIsProcessingRef.current = isProcessing;

    // Cleanup on unmount
    return () => {
      if (loopAnimationRef.current) {
        loopAnimationRef.current.stop();
      }
    };
  }, [isProcessing, shimmerAnim, opacityAnim]);

  const handleLongPress = () => {
    if (!channel || !message) return;

    const sheetItems: BottomSheetItem["sheetItems"] = [];
    // Translate option (only for messages not from current user and with transcript)
    if (onTranslateMessage && !isMyMsg && transcript) {
      const currentMessage = message as SendbirdFileMessage;
      // Show "Hide Translation" if translation has been fetched and is currently visible
      // We check translationResult (not differentTranslation) because even if the translation
      // is the same as original text, we still fetched it and user can toggle visibility
      const isShowingTranslation = showTranslation && translationResult;

      sheetItems.push({
        icon: "translate" as const,
        title: isShowingTranslation
          ? STRINGS.LABELS.CHANNEL_MESSAGE_HIDE_TRANSLATION
          : STRINGS.LABELS.CHANNEL_MESSAGE_SHOW_TRANSLATION,
        onPress: () => onTranslateMessage(currentMessage),
      });
    }
    // Copy transcript if available
    if (transcript) {
      sheetItems.push({
        icon: "copy",
        title: STRINGS.LABELS.CHANNEL_MESSAGE_COPY,
        onPress: () => {
          clipboardService.setString(transcript);
          toast.show(STRINGS.TOAST.COPY_OK, "success");
        },
      });
    }

    // Reply option
    if (!channel.isEphemeral && channel.isGroupChannel()) {
      if (sbOptions.uikit.groupChannel.channel.replyType === "thread") {
        // For thread reply, we need to use onPressReplyMessageInThread from GroupChannelFragment
        // Since we're in renderCustomTypeMessage, we can't access it directly
        // But we can still use setMessageToReply which will trigger thread navigation
        sheetItems.push({
          icon: "thread" as const,
          title: STRINGS.LABELS.CHANNEL_MESSAGE_THREAD,
          disabled: Boolean(message.parentMessageId),
          onPress: () => {
            setMessageToReply(message);
          },
        });
      } else if (
        sbOptions.uikit.groupChannel.channel.replyType === "quote_reply"
      ) {
        sheetItems.push({
          icon: "reply" as const,
          title: STRINGS.LABELS.CHANNEL_MESSAGE_REPLY,
          disabled: Boolean(message.parentMessageId),
          onPress: () => {
            setMessageToReply(message);
          },
        });
      }
    }

    // Download file
    if (fileMessage.isFileMessage()) {
      sheetItems.push({
        icon: "download",
        title: STRINGS.LABELS.CHANNEL_MESSAGE_SAVE,
        onPress: () => {
          fileService
            .save({
              fileUrl: fileMessage.url,
              fileName: fileMessage.name,
              fileType: fileMessage.type,
            })
            .then(() => {
              toast.show(STRINGS.TOAST.DOWNLOAD_OK, "success");
            })
            .catch(() => {
              toast.show(STRINGS.TOAST.DOWNLOAD_ERROR, "error");
            });
        },
      });
    }

    // Delete message (only for my messages)
    if (
      !channel.isEphemeral &&
      isMyMsg &&
      message.sendingStatus === "succeeded"
    ) {
      sheetItems.push({
        icon: "delete",
        title: STRINGS.LABELS.CHANNEL_MESSAGE_DELETE,
        titleColor: colors.ui.dialog.default.none.destructive,
        onPress: () => {
          alert({
            title: STRINGS.LABELS.CHANNEL_MESSAGE_DELETE_CONFIRM_TITLE,
            buttons: [
              { text: STRINGS.LABELS.CHANNEL_MESSAGE_DELETE_CONFIRM_CANCEL },
              {
                text: STRINGS.LABELS.CHANNEL_MESSAGE_DELETE_CONFIRM_OK,
                style: "destructive",
                onPress: async () => {
                  try {
                    await channel.deleteMessage(message);
                  } catch {
                    toast.show(STRINGS.TOAST.DELETE_MSG_ERROR, "error");
                  }
                },
              },
            ],
          });
        },
      });
    }

    // Open bottom sheet with reaction header if enabled
    const bottomSheetItem = {
      sheetItems,
      HeaderComponent: shouldRenderReaction(channel, enableReactions)
        ? ({ onClose }: { onClose: () => Promise<void> }) => (
            <ReactionAddons.BottomSheet
              message={message}
              channel={channel}
              onClose={onClose}
            />
          )
        : undefined,
    };

    openSheet(bottomSheetItem);
  };

  const handleCreateTask = async (
    taskToCreate?: any,
  ): Promise<Issue | null> => {
    const finalTask = taskToCreate || task;
    if (!finalTask) return null;
    const response = await onCreateTask(
      message.messageId,
      finalTask,
      false,
      {
        message: transcript || "",
        timestamp: message.createdAt,
      },
      message,
    );
    return response as Issue;
  };

  const handleDismiss = async () => {
    // Remove task from audio message data
    const updatedData = { ...audioData };
    delete updatedData.task;
    await channel.updateFileMessage(message.messageId, {
      data: JSON.stringify(updatedData),
      customType: "audio",
    });
  };

  const handleNavigateToTask = (task: any) => {
    router.push({
      pathname: "/create-edit-todo",
      params: {
        summary: task.summary,
        assignee: task.assignee,
        duedate: task.duedate,
      },
    });
  };

  // Progress bar component with shimmer effect
  const ProgressBar = () => {
    const [containerWidth, setContainerWidth] = useState(0);

    // Simple translateX: from -width (left) to +width (right)
    const translateX =
      containerWidth > 0
        ? shimmerAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [-containerWidth, containerWidth],
          })
        : 0;

    return (
      <Animated.View
        style={{
          opacity: opacityAnim,
          height: 2,
          backgroundColor: "rgba(0, 0, 0, 0.1)",
          borderRadius: 1,
          overflow: "hidden",
          marginBottom: 6,
          position: "relative",
        }}
        onLayout={(event) => {
          const width = event.nativeEvent.layout.width;
          if (width > 0) {
            setContainerWidth(width);
          }
        }}
      >
        {/* Shimmer bar running from left to right */}
        {containerWidth > 0 && (
          <Animated.View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              height: "100%",
              width: containerWidth,
              backgroundColor: "#0DA6F2",
              borderRadius: 1,
              transform: [{ translateX }],
            }}
          />
        )}
      </Animated.View>
    );
  };

  // When processing, show loading overlay like video/image
  if (isProcessing) {
    return (
      <Pressable onLongPress={handleLongPress}>
        <Box
          className={classNames(
            "bg-[#C7EBFC] rounded-[19px] p-3 mt-2 flex-col",
            {
              "bg-[#C7EBFC]": isMyMsg,
              "bg-[#EEEEEE]": !isMyMsg,
            },
          )}
          style={{ gap: 6, position: "relative", alignItems: "center" }}
        >
          {/* Loading Indicator - Centered */}
          <Box
            style={{
              justifyContent: "center",
              alignItems: "center",
              minHeight: 60,
              width: 240,
              alignSelf: "center",
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: "#FFFFFF",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <LoadingIndicator hideOverlay={true} size={30} mode="light" />
            </View>
          </Box>
        </Box>
        {/* Reactions */}
        {channel && message && (
          <ReactionAddons.Message channel={channel} message={message} />
        )}
      </Pressable>
    );
  }

  // If task is already created, show TaskInChat instead of task suggestion
  if (taskId) {
    return (
      <Pressable onLongPress={handleLongPress}>
        <Box
          className={classNames(
            "bg-[#C7EBFC] rounded-[19px] p-3 mt-2 flex-col",
            {
              "bg-[#C7EBFC]": isMyMsg,
              "bg-[#EEEEEE]": !isMyMsg,
            },
          )}
          style={{ gap: 6 }}
        >
          {/* Audio Player */}
          <Box>
            <AudioPlayer
              audioUrl={fileMessage.url}
              fileName={displayFileName}
            />
          </Box>

          {(taskId || transcript) && (
            <Box className="h-[1px] bg-[#00000020] my-1" />
          )}

          {/* Task In Chat */}
          <Box className="bg-white/80 rounded-[19px] p-1 shadow-sm border border-[#00000015] overflow-hidden">
            <TaskInChat
              id={taskId}
              users={users}
              jiraCustomField={jiraCustomField}
              completeTask={(_task) => {
                if (_task.status?.name === "Done") {
                  return;
                }
                setFocusedTask(_task);
                setImage(null);
                completeTask();
              }}
              taskName={message.message}
              messageText={transcript || message.message}
              projectId={projectId}
              channel={channel}
              message={message}
              isInAudioMessage={true}
              triggerTranslateId={triggerTranslateId}
              onTranslateTriggered={onTranslateTriggered}
              onTranslationStateChange={onTranslationStateChange}
              onPress={(issue) => {
                router.push({
                  pathname: "/create-edit-todo",
                  params: { taskId: issue?.id },
                });
              }}
            />
          </Box>
        </Box>
        {/* Reactions */}
        {channel && message && (
          <ReactionAddons.Message channel={channel} message={message} />
        )}
      </Pressable>
    );
  }
  // Otherwise, show audio player with transcript and task suggestion
  return (
    <Pressable onLongPress={handleLongPress}>
      <Box
        className={classNames("bg-[#C7EBFC] rounded-[19px] p-3 mt-2 flex-col", {
          "bg-[#C7EBFC]": isMyMsg,
          "bg-[#EEEEEE]": !isMyMsg,
        })}
        style={{ gap: 6 }}
      >
        {/* Audio Player */}
        <Box>
          <AudioPlayer audioUrl={fileMessage.url} fileName={displayFileName} />
        </Box>

        {/* Divider nhẹ */}
        {(task || transcript) && (
          <Box className="h-[1px] bg-[#00000020] my-1" />
        )}

        {/* Transcript (khi không có task) */}
        {transcript && !task && (
          <Box>
            <Text
              className={classNames("font-[400]", {
                "text-[#000000E0] text-[16px]": !showTranslation,
                "text-[#00000080] text-[12px]": showTranslation,
              })}
            >
              {transcript}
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
              <Box className="mt-2">
                <TranslateButtonAnimated
                  onPress={handleTranslate}
                  translateText={t("channelMessage.translate")}
                />
              </Box>
            )}

            {/* Loading Indicator */}
            {isPending && (
              <Box className="flex-col">
                <Box className="h-[1px] bg-[#00000020] my-1 w-full" />
                <Box className="flex-row items-center justify-center gap-2">
                  <ActivityIndicator size="small" color="#000000E0" />
                </Box>
              </Box>
            )}
          </Box>
        )}

        {/* Task Suggestion */}
        {task && (
          <Box
            className="bg-white/80 rounded-[19px] p-1 shadow-sm border border-[#00000015]"
            style={{ overflow: "hidden" }}
          >
            <TaskSuggestion
              users={users}
              currentUser={currentUser}
              suggestion={{ task }}
              messageText={transcript || ""}
              channel={channel}
              message={message}
              createTask={handleCreateTask}
              dismiss={handleDismiss}
              navigateToTask={handleNavigateToTask}
              isInAudioMessage={true}
            />
          </Box>
        )}
      </Box>
      {/* Reactions */}
      {channel && message && (
        <ReactionAddons.Message channel={channel} message={message} />
      )}
    </Pressable>
  );
};

export default AudioMessageRenderer;
