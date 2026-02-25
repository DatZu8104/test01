import { Project } from "@/api/projects";
import SquareAvatar from "@/components/SquareAvatar";
import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import React from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Modal,
  TouchableOpacity,
  useWindowDimensions,
} from "react-native";

interface ProjectAddedModalProps {
  visible: boolean;
  project: Project | null;
  onClose: () => void;
  onGoToProject: () => void;
  onLeaveProject?: () => void;
}

const ProjectAddedModal = ({
  visible,
  project,
  onClose,
  onGoToProject,
  onLeaveProject,
}: ProjectAddedModalProps) => {
  const { t } = useTranslation("project");
  const { t: tCommon } = useTranslation("common");
  const { width } = useWindowDimensions();

  if (!project) {
    return null;
  }

  const handleLeaveProject = () => {
    Alert.alert(
      t("projectAdded.leaveProjectConfirmTitle") || "Leave project?",
      t("projectAdded.leaveProjectConfirmMessage") ||
        "If you change your mind, you will need to be re-invited",
      [
        {
          text: tCommon("cancel") || "Cancel",
          style: "cancel",
        },
        {
          text: t("projectAdded.leaveProject") || "Leave project",
          onPress: () => {
            onLeaveProject?.();
            onClose();
          },
          style: "destructive",
        },
      ],
    );
  };

  const handleGoToProject = () => {
    onGoToProject();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Box className="flex-1 justify-center items-center bg-black/50 px-5">
        <Box
          className="bg-white rounded-3xl pt-8 pb-6 px-6 max-w-[400px]"
          style={{
            width: width - 40,
          }}
        >
          <VStack className="items-center">
            {/* Waving hand emoji and "You've been added to" in one row */}
            <HStack className="items-center justify-center mb-2 gap-2">
              <Text className="text-2xl">👋</Text>
              <Text className="text-typography-700 text-center text-base">
                {t("projectAdded.youveBeenAddedTo") || "You've been added to"}
              </Text>
            </HStack>

            {/* Project name */}
            <Text className="text-info-600 text-center font-semibold text-2xl mb-8">
              {project.name}
            </Text>

            {/* Project image with badge */}
            <Box className="mb-8">
              <SquareAvatar
                uri={project.thumbnailUrl}
                name={project.projectKey}
                imageClassName="border-info-500 border-4 w-[120px] h-[120px] rounded-[24px]"
                nameClassName="bg-info-500 color-white border-info-500 px-3 py-1 border rounded-full font-bold"
              />
            </Box>

            {/* "Let's go!" button */}
            <TouchableOpacity
              className="bg-[#1B3E72] rounded-full mb-6 w-[137px] h-[29px] py-1 px-8"
              onPress={handleGoToProject}
              activeOpacity={0.8}
            >
              <Center>
                <Text className="text-white font-semibold text-base">
                  {t("projectAdded.letsGo") || "Let's go!"}
                </Text>
              </Center>
            </TouchableOpacity>

            {/* Footer */}
            <VStack className="items-center">
              <Text className="text-typography-700 text-center text-sm mb-2">
                {t("projectAdded.wereYouAddedByMistake") ||
                  "Were you added by mistake?"}
              </Text>
              <TouchableOpacity onPress={handleLeaveProject}>
                <Text className="text-typography-700 text-center text-sm underline">
                  {t("projectAdded.leaveProject") || "Leave project"}
                </Text>
              </TouchableOpacity>
            </VStack>
          </VStack>
        </Box>
      </Box>
    </Modal>
  );
};

export default ProjectAddedModal;
