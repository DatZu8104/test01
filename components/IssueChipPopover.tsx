import CrossCircleSVG from "@/components/svg/CrossCircle";
import { Box } from "@/components/ui/box";
import { Icon } from "@/components/ui/icon";
import {
  Popover,
  PopoverBackdrop,
  PopoverBody,
  PopoverContent,
} from "@/components/ui/popover";
import { Text } from "@/components/ui/text";
import { Colors } from "@/constants/Colors";
import useTaskCompletionHelpers from "@/hooks/useTaskCompletionHelpers";
import { format } from "date-fns";
import { router } from "expo-router";
import { Camera, CircleCheck, Info } from "lucide-react-native";
import { useState } from "react";
import { TouchableOpacity } from "react-native";

export type ChannelTask = {
  id: string;
  summary: string;
  due_date: string | null;
  created_at?: string | null;
  status?: string;
  taskLinkId?: string;
};

type IssueChipPopoverProps = {
  task: ChannelTask;
  channelId?: string;
};

export default function IssueChipPopover({
  task,
  channelId,
}: IssueChipPopoverProps) {
  const [popoverKey, setPopoverKey] = useState(0);
  const { openImagePicker, setImage, transitionTaskMutation } =
    useTaskCompletionHelpers(true, task.id, channelId);

  const isTaskOverdue = () => {
    if (!task.due_date) return false;
    const dueDate = new Date(task.due_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return dueDate < today;
  };

  const resetPopover = () => setPopoverKey((prev) => prev + 1);
  const formatDate = (dateString?: string | null): string => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return "N/A";
    return format(date, "d MMM yyyy");
  };

  return (
    <Popover
      key={popoverKey}
      placement="bottom left"
      size="md"
      trigger={(triggerProps) => (
        <TouchableOpacity
          {...triggerProps}
          className="flex-row items-center gap-2"
        >
          <Box
            className={`border border-gray-300 rounded-full p-2 flex-row items-center gap-2 ${
              isTaskOverdue() ? "bg-error-0 border-error-200" : ""
            }`}
          >
            <CrossCircleSVG
              color={
                isTaskOverdue()
                  ? Colors.tailwind.error[500]
                  : Colors.tailwind.typography[800]
              }
            />
            <Text
              className={`max-w-[130px] ${isTaskOverdue() ? "text-error-500" : ""}`}
              numberOfLines={1}
              isTruncated
            >
              {task.summary}
            </Text>
          </Box>
        </TouchableOpacity>
      )}
    >
      <PopoverBackdrop />
      <PopoverContent className="bg-white mb-8 shadow-md">
        <PopoverBody className="bg-white">
          <Box className="gap-4 bg-white">
            <Box className="rounded-lg border border-outline-200 px-3 py-2 gap-1">
              <Text size="sm" className="text-typography-600">
                Created: {formatDate(task.created_at)}
              </Text>
              <Text size="sm" className="text-typography-600">
                Expiry: {formatDate(task.due_date)}
              </Text>
            </Box>

            <TouchableOpacity
              onPress={() => {
                setImage(null);
                openImagePicker();
                resetPopover();
              }}
            >
              <Box className="flex-row items-center gap-2">
                <Icon as={Camera} size="xl" />
                <Text size="md">Add completion photo</Text>
              </Box>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                transitionTaskMutation({ taskId: task.id });
                resetPopover();
              }}
            >
              <Box className="flex-row items-center gap-2">
                <Icon as={CircleCheck} size="xl" />
                <Text size="md">Just mark completed</Text>
              </Box>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                router.push({
                  pathname: "/create-edit-todo",
                  params: { taskId: task.id },
                });
                resetPopover();
              }}
            >
              <Box className="flex-row items-center gap-2">
                <Icon as={Info} size="xl" />
                <Text size="md">See details</Text>
              </Box>
            </TouchableOpacity>

            {/* Unlink from channel is intentionally disabled for now. */}
          </Box>
        </PopoverBody>
      </PopoverContent>
    </Popover>
  );
}
