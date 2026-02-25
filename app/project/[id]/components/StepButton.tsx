import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, Text, View } from "react-native";

const StepButton = ({
  onContinue,
  isDisabled,
}: {
  onContinue: () => void;
  isDisabled: boolean;
}) => {
  const { t } = useTranslation("project");
  return (
    <View
      className="items-center"
      style={{
        left: 0,
        right: 0,
      }}
    >
      <Pressable
        disabled={isDisabled}
        onPress={onContinue}
        className={`${isDisabled ? "bg-[#7690B6]" : "bg-[#1B3E72]"} rounded-full py-4 items-center`}
        style={{
          left: 0,
          right: 0,
          width: "80%",
          // iOS Shadow
          shadowColor: "#1B3E72",
          shadowOffset: {
            width: 0,
            height: 0,
          },
          shadowOpacity: 0.25,
          shadowRadius: 10,
          // Android Shadow
          elevation: 10,
        }}
      >
        <Text className="text-white text-lg font-semibold">
          {t("createProject.actions.continue")}
        </Text>
      </Pressable>
    </View>
  );
};

export default StepButton;
