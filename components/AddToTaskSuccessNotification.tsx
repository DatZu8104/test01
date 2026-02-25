import { CheckCircle } from "lucide-react-native";
import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Text, TouchableOpacity, View } from "react-native";

const AddToTaskSuccessNotification = ({
  onDone,
  onShowTask,
  taskName,
}: {
  onDone: () => void;
  onShowTask: () => void;
  taskName?: string;
}) => {
  const { t } = useTranslation("project");
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    });

    animation.start();

    return () => {
      animation.stop();
      fadeAnim.setValue(0);
    };
  }, [fadeAnim]);

  return (
    <Animated.View
      style={{ opacity: fadeAnim }}
      className="flex-1 items-center justify-center bg-black/30 px-6"
    >
      <View className="bg-white rounded-[20px] p-[20px] w-full max-w-80 items-center">
        <View className="mb-3">
          <View className="bg-[#E4FFF4] border border-success-200 rounded-full p-3">
            <CheckCircle size={48} color="#348352" strokeWidth={2} />
          </View>
        </View>

        <Text className="text-xl font-bold text-center text-black mb-3">
          {t("taskSuccessModal.title")}
        </Text>

        <Text className="text-base text-center text-gray-600 mb-16">
          {t("taskSuccessModal.addedTo")}{" "}
          <Text className="font-semibold text-black">
            {taskName || t("taskTitle")}
          </Text>
        </Text>

        <TouchableOpacity
          onPress={onShowTask}
          className="bg-info-500 rounded-full px-5 py-2 w-full mb-3"
          style={{
            shadowColor: "#1B3E72",
            shadowOffset: {
              width: 0,
              height: 5,
            },
            shadowOpacity: 0.15,
            shadowRadius: 5,
            elevation: 5,
          }}
        >
          <Text className="text-white text-center font-semibold text-base">
            {t("taskSuccessModal.openTask")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={onDone}>
          <Text className="text-info-500 text-center font-semibold text-base">
            {t("common:actions.done")}
          </Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

export default AddToTaskSuccessNotification;
