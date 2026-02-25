import { Issue } from "@/api/task";
import { Colors } from "@/constants/Colors";
import { JIRA_STATUSES } from "@/constants/token";
import { AntDesign } from "@expo/vector-icons";
import classNames from "classnames";
import { ImagePickerAsset } from "expo-image-picker";
import {
  Image,
  TouchableOpacity,
  TouchableWithoutFeedback,
} from "react-native";
import OverlayBlurView from "./OverlayBlurView";
import Task from "./Task";
import { Box } from "./ui/box";
import { HStack } from "./ui/hstack";
import { Text } from "./ui/text";
import { VStack } from "./ui/vstack";

const TaskCompletionOverlay = ({
  task,
  image,
  onClose,
  onPhotoPressed,
  onCompletePressed,
}: {
  task: Issue;
  image: ImagePickerAsset | null;
  onClose: () => void;
  onPhotoPressed: () => void;
  onCompletePressed: () => void;
}) => {
  const isTaskDone = task.fields.status.name === JIRA_STATUSES.DONE;

  return (
    <OverlayBlurView intensity={30}>
      <TouchableWithoutFeedback onPress={onClose}>
        <Box className="flex flex-1 items-center justify-center">
          <Box className="w-3/4">
            <Task issue={task} />
            <HStack className="mt-4 w-full justify-start gap-6">
              <TouchableOpacity onPress={onPhotoPressed}>
                <VStack className="items-center gap-1">
                  <Box className="w-[70] h-[70] items-center justify-center bg-background-white rounded-3xl overflow-hidden">
                    {image ? (
                      <Image
                        source={{ uri: image.uri }}
                        className="w-full h-full"
                      />
                    ) : (
                      <AntDesign
                        name="camerao"
                        size={26}
                        color={Colors.tailwind.typography.gray400}
                      />
                    )}
                  </Box>
                  <Text size="lg" className="text-center">
                    Photo
                  </Text>
                </VStack>
              </TouchableOpacity>
              <TouchableOpacity
                className={classNames({
                  "opacity-50": isTaskDone,
                })}
                disabled={isTaskDone}
                onPress={onCompletePressed}
              >
                <VStack className="items-center gap-1">
                  <Box className="w-[70] h-[70] items-center justify-center bg-background-white rounded-3xl">
                    <AntDesign
                      name="checkcircleo"
                      size={26}
                      color={Colors.tailwind.typography.gray400}
                    />
                  </Box>
                  <Text size="lg" className="text-center">
                    Complete
                  </Text>
                </VStack>
              </TouchableOpacity>
            </HStack>
          </Box>
        </Box>
      </TouchableWithoutFeedback>
    </OverlayBlurView>
  );
};

export default TaskCompletionOverlay;
