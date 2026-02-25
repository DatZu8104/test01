import createProjectAnimation from "@/assets/animations/create-project.json";
import LottieView from "lottie-react-native";
import React from "react";
import { Text, View } from "react-native";

interface ProjectCreationLoadingProps {
  title: string;
  description: string;
}

const ProjectCreationLoading: React.FC<ProjectCreationLoadingProps> = ({
  title,
  description,
}) => {
  return (
    <View className="flex-1 justify-center items-center px-6 bg-white">
      <Text className="text-2xl font-bold text-typography-900 text-center mb-12">
        {title}
      </Text>

      <View className="mb-12">
        <LottieView
          source={createProjectAnimation}
          autoPlay
          loop
          style={{
            width: 500,
            height: 500,
          }}
        />
      </View>

      <Text className="text-base text-typography-500 text-center leading-5">
        {description}
      </Text>
    </View>
  );
};

export default ProjectCreationLoading;
