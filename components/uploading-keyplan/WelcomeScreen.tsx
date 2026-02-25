import LottieView from "lottie-react-native";
import React from "react";
import { useTranslation } from "react-i18next";
import { Image, Text, View } from "react-native";

interface WelcomeScreenProps {
  projectName: string;
  projectImage?: string;
  projectKey: string;
}

export const WelcomeScreen = ({
  projectName,
  projectImage,
  projectKey,
}: WelcomeScreenProps) => {
  const { t } = useTranslation("keyplanUpload");
  return (
    <View className="pt-10 pb-20 flex items-center justify-center mt-5">
      {/* Title */}
      <Text className="text-2xl font-bold text-typography-900 text-center mb-4">
        {t("welcome.title", { projectName })}
      </Text>

      {/* Confetti Animation Background */}
      <View className="relative mb-8">
        <LottieView
          source={require("@/assets/animations/keyplan-upload-animation.json")}
          style={{
            width: 500,
            height: 500,
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: [{ translateX: -400 }, { translateY: -250 }],
          }}
          autoPlay
          loop
        />

        {/* Project Image */}
        {projectImage ? (
          <View className="relative">
            <Image
              source={{ uri: projectImage }}
              className="border-4 border-info-500 rounded-[30px] w-[120px] h-[120px]"
              resizeMode="cover"
            />
            <View className="absolute bottom-[-10px] left-1/2 -translate-x-1/2 bg-info-500 px-3 py-1 rounded-full">
              <Text className="text-white font-semibold text-md">
                {projectKey}
              </Text>
            </View>
          </View>
        ) : (
          <View className="w-[120px] h-[120px] rounded-[30px] bg-info-500 items-center justify-center">
            <Text className="text-white text-6xl font-bold">{projectKey}</Text>
          </View>
        )}
      </View>

      {/* Subtitle */}
      <Text className="text-base text-typography-600 text-center leading-6">
        {t("welcome.subtitle")}
      </Text>
    </View>
  );
};
