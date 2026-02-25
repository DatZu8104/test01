import { TouchableOpacity } from "react-native";

import { EvilIcons } from "@expo/vector-icons";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useQuery } from "@tanstack/react-query";

import { getTaskById } from "@/api/task";
import { CreateTodo } from "@/app/create-edit-todo";
import LoadingIndicator from "@/components/LoadingIndicator";
import CircleCheckSVG from "@/components/svg/CircleCheck";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";

interface TaskFormBottomSheetProps {
  taskId: string;
  onClose: () => void;
}

// Wrapper component để sử dụng CreateTodo trong bottom sheet
const TaskFormBottomSheet = ({ taskId, onClose }: TaskFormBottomSheetProps) => {
  const { data: task, isLoading } = useQuery({
    queryKey: ["getTaskById", taskId],
    queryFn: () => getTaskById(taskId),
  });

  const taskTitle = task?.fields?.summary || "";

  return (
    <>
      <Box className="pt-2 pb-2 px-4 border-b border-gray-200">
        <HStack className="items-center justify-between">
          <HStack className="items-center gap-2 flex-1" style={{ minWidth: 0 }}>
            <CircleCheckSVG size={20} color="#404040" />
            <Text
              className="font-bold text-lg color-typography-800 flex-1"
              numberOfLines={1}
              isTruncated
              style={{ flexShrink: 1 }}
            >
              {taskTitle}
            </Text>
          </HStack>
          <TouchableOpacity
            testID="close-button"
            onPress={onClose}
            className="size-[30px] rounded-full bg-gray-100 items-center justify-center ml-2"
            style={{ flexShrink: 0 }}
          >
            <EvilIcons name="close" size={18} color="#525252" />
          </TouchableOpacity>
        </HStack>
      </Box>

      <BottomSheetScrollView>
        <Box className="flex-1">
          <CreateTodo taskId={taskId} hideHeader={true} onClose={onClose} />
        </Box>
      </BottomSheetScrollView>

      {isLoading && <LoadingIndicator mode="light" overlay />}
    </>
  );
};

export default TaskFormBottomSheet;
