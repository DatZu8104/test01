import { ResizeMode, Video } from "expo-av";
import { router } from "expo-router";
import { ChevronDown, ChevronUp, FileText, Plus } from "lucide-react-native";
import { useState } from "react";
import { TouchableOpacity } from "react-native";

import { usePlatformService } from "@sendbird/uikit-react-native";
import { VideoThumbnail } from "@sendbird/uikit-react-native-foundation";
import type { SendbirdFileMessage } from "@sendbird/uikit-utils";

import Logger from "@/api/Logger";
import type { Issue } from "@/api/task";

import { getThumbnailUriFromFileMessage } from "@/local_packages/uikit-utils/src/sendbird/message";
import TaskSuggestionSitewalk from "./TaskSuggestionSitewalk";
import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionIcon,
  AccordionItem,
  AccordionTitleText,
  AccordionTrigger,
} from "./ui/accordion";
import { Box } from "./ui/box";
import { Divider } from "./ui/divider";
import { HStack } from "./ui/hstack";
import { Icon } from "./ui/icon";
import { Text } from "./ui/text";
import { VStack } from "./ui/vstack";

interface SitewalkTaskSuggestionMessageProps {
  message: SendbirdFileMessage;
  channel: any;
  users: any[];
  currentUser: string;
  onCreateTask: (
    messageId: number,
    task: any,
    isSitewalk: boolean,
  ) => Promise<Issue>;
}

const SitewalkTaskSuggestionMessage = ({
  message,
  channel,
  users,
  currentUser,
  onCreateTask,
}: SitewalkTaskSuggestionMessageProps) => {
  const [showVideo, setShowVideo] = useState(false);
  const [showFullTranscript, setShowFullTranscript] = useState(false);
  const { mediaService } = usePlatformService();

  try {
    const data = JSON.parse(message.data);
    const sitewalkInfo = data?.tasks_sitewalk || {};
    const tasks = sitewalkInfo?.tasks || [];
    const transcript = sitewalkInfo?.info?.transcript || "";
    const videoUrl = message.url;
    const thumbnailUrl = getThumbnailUriFromFileMessage(message);

    const createTask = async (
      taskToCreate: any,
      index?: number,
    ): Promise<Issue | null> => {
      try {
        const response = await onCreateTask(
          message.messageId,
          taskToCreate,
          true,
        );
        return response;
      } catch (error) {
        console.error("Error creating task:", error);
        return null;
      }
    };

    return (
      <VStack className="w-full p-4 gap-4">
        {/* Video Section */}
        <Box className="rounded-2xl overflow-hidden bg-gray-50">
          {showVideo ? (
            <Video
              source={{ uri: videoUrl }}
              style={{ width: "100%", aspectRatio: 16 / 9 }}
              useNativeControls
              resizeMode={ResizeMode.CONTAIN}
              shouldPlay
              positionMillis={1000}
            />
          ) : (
            <TouchableOpacity
              onPress={() => setShowVideo(true)}
              activeOpacity={0.8}
            >
              <VideoThumbnail
                source={thumbnailUrl}
                fetchThumbnailFromVideoSource={(uri) =>
                  mediaService.getVideoThumbnail({ url: uri, timeMills: 1000 })
                }
                style={{ width: "100%", aspectRatio: 16 / 9 }}
                iconSize={48}
              />
            </TouchableOpacity>
          )}

          {/* Summary Section with Accordion */}
          <Accordion
            type="single"
            variant="unfilled"
            defaultValue={["summary"]}
            className="w-full bg-gray-50 rounded-xl"
          >
            <AccordionItem value="summary">
              <AccordionHeader>
                <AccordionTrigger>
                  {({ isExpanded }) => (
                    <HStack className="items-center justify-between w-full">
                      <AccordionTitleText className="text-typography-700 text-base font-semibold">
                        Summary
                      </AccordionTitleText>
                      <AccordionIcon
                        as={isExpanded ? ChevronUp : ChevronDown}
                      />
                    </HStack>
                  )}
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionContent>
                <Box>
                  <Text
                    className="text-gray-800 text-sm font-normal leading-5"
                    numberOfLines={showFullTranscript ? undefined : 4}
                  >
                    {transcript}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowFullTranscript(!showFullTranscript)}
                    className="mt-2"
                  >
                    <HStack className="items-center gap-1">
                      <Icon
                        as={FileText}
                        size="sm"
                        className="color-info-500"
                      />
                      <Text className="text-info-500 text-sm font-medium">
                        {showFullTranscript ? "Show less" : "Full transcript"}
                      </Text>
                    </HStack>
                  </TouchableOpacity>
                </Box>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </Box>

        {/* Tasks to Create Section with Accordion */}
        <Accordion
          type="single"
          variant="unfilled"
          defaultValue={["tasks"]}
          className="w-full bg-gray-50 rounded-xl"
        >
          <AccordionItem value="tasks">
            <AccordionHeader>
              <AccordionTrigger>
                {({ isExpanded }) => (
                  <HStack className="items-center justify-between">
                    <Plus size={20} color="#E77828" />
                    <AccordionTitleText className="text-typography-700 text-base font-bold ml-2">
                      New tasks
                    </AccordionTitleText>
                    <AccordionIcon as={isExpanded ? ChevronUp : ChevronDown} />
                  </HStack>
                )}
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionContent>
              <VStack className="gap-3 px-0">
                {tasks.map((task: any, index: number) => (
                  <>
                    {index === tasks.length - 1 && <Divider />}
                    <TaskSuggestionSitewalk
                      key={`task-suggestion-${index}`}
                      users={users}
                      currentUser={currentUser}
                      suggestion={{ task }}
                      channel={channel}
                      message={message}
                      videoUrl={task.videoUrl}
                      thumbnailUrl={task.thumbnailUrl}
                      createTask={(taskToCreate) =>
                        createTask(taskToCreate || task, index)
                      }
                      dismiss={() => {
                        const newTasks = [...tasks];
                        newTasks.splice(index, 1);
                        if (newTasks.length === 0) {
                          channel.deleteMessage(message);
                        } else {
                          channel.updateFileMessage(message.messageId, {
                            data: JSON.stringify({
                              tasks_sitewalk: newTasks,
                            }),
                          });
                        }
                      }}
                      navigateToTask={(task) => {
                        router.push({
                          pathname: "/create-edit-todo",
                          params: {
                            summary: task.summary,
                            assignee: task.assignee,
                            duedate: task.duedate,
                          },
                        });
                      }}
                    />
                  </>
                ))}
              </VStack>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </VStack>
    );
  } catch (error) {
    Logger.error("Error parsing sitewalk task suggestion:", error);
    return null;
  }
};

export default SitewalkTaskSuggestionMessage;
