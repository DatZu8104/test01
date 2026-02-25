import React from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
interface StepProgressProps {
  stepNumber: number;
  totalSteps: number;
}

const StepProgress: React.FC<StepProgressProps> = ({
  stepNumber,
  totalSteps,
}) => {
  const { t } = useTranslation("project");
  const progressPercentage =
    totalSteps > 0 ? (stepNumber / totalSteps) * 100 : 0;
  return (
    <View className="mb-7">
      <Text className="text-sm text-[#737373] mb-2">
        {t("createProject.stepProgress", {
          current: stepNumber,
          total: totalSteps,
        })}
      </Text>
      {/* progress bar */}
      <View className="w-full h-1.5 bg-[#DDDCDB] rounded-full">
        <View
          className="h-full bg-[#335C99] rounded-full"
          style={{ width: `${progressPercentage}%` }}
        />
      </View>
    </View>
  );
};

export default StepProgress;
