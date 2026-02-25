import React from "react";
import { Image, ImageSourcePropType, Text, View } from "react-native";

interface StepDescriptionProps {
  stepIconSource: ImageSourcePropType;
  stepTitle: string;
  stepDescription: string;
}

const StepDescription: React.FC<StepDescriptionProps> = ({
  stepIconSource,
  stepTitle,
  stepDescription,
}) => {
  return (
    <View className="mb-3">
      <View className="flex-row items-center mb-2">
        <Image source={stepIconSource} className="w-6 h-6 mr-2" />
        <Text className="text-lg font-medium text-black">{stepTitle}</Text>
      </View>

      {/* description */}
      <Text className="text-sm text-[#737373] ">{stepDescription}</Text>
    </View>
  );
};

export default StepDescription;
