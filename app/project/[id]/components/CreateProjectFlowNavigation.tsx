import { VStack } from "@/components/ui/vstack";
import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";
import { CreateProjectStage } from "../types/create-project-flow";

interface CreateProjectFlowNavigationProps {
  onCancel: () => void;
  currentStage: CreateProjectStage;
  onBack: () => void;
  onContinue: () => void;
}
const CreateProjectFlowNavigation: React.FC<
  CreateProjectFlowNavigationProps
> = ({ onCancel, currentStage, onBack, onContinue }) => {
  const isFinalStep = currentStage === CreateProjectStage.PROJECT_CREATE;
  const { t } = useTranslation("project");

  const renderLeftButton = () => {
    const isFirstStep = currentStage === CreateProjectStage.PROJECT_TITLE;
    return (
      <Pressable
        onPress={isFirstStep ? onCancel : onBack}
        accessibilityRole="button"
      >
        <Text className="font-medium text-lg text-[#007AFF]">
          {isFirstStep
            ? t("createProject.actions.cancel")
            : t("createProject.actions.back")}
        </Text>
      </Pressable>
    );
  };

  return (
    <VStack className="bg-white border-b border-gray-200">
      <View className="flex-row items-center justify-between px-6 py-3">
        {isFinalStep ? <View className="w-12" /> : renderLeftButton()}
        <Text className="font-medium text-lg">{t("createProject.title")}</Text>
        {/* Right Empty Space (same width as left button) */}
        <View className="w-12" />
      </View>
    </VStack>
  );
};

export default CreateProjectFlowNavigation;
