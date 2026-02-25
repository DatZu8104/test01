import Ionicons from "@expo/vector-icons/Ionicons";
import classNames from "classnames";
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { Box } from "./ui/box";
import { Text } from "./ui/text";

const OverviewCard = ({
  icon,
  title,
  count,
  onPress,
  variant,
}: {
  icon: string;
  title: string;
  count: number;
  onPress: () => void;
  variant?: "warning";
}) => {
  const isWarning = variant === "warning";

  return (
    <Box className="pt-[10px]">
      <TouchableOpacity
        onPress={onPress}
        className={classNames(
          "w-[120] h-24 rounded-2xl items-start justify-end relative flex p-2 border",
          {
            "bg-red-100 border-red-500": isWarning,
            "border-gray-300": !isWarning,
          },
        )}
      >
        <Box className="mb-2">
          <Ionicons
            name={icon as any}
            size={34}
            color={isWarning ? "red" : "black"}
          />
        </Box>
        <Text
          size="xl"
          className={classNames("text-sm text-center", {
            "text-red-500": isWarning,
          })}
        >
          {title}
        </Text>
        <View
          className={classNames(
            "absolute top-1 right-1 rounded-full w-6 h-6 items-center justify-center",
            {
              "bg-red-700": isWarning,
              "bg-tertiary-0": !isWarning,
            },
          )}
        >
          <Text className="text-white text-xs">{count}</Text>
        </View>
      </TouchableOpacity>
    </Box>
  );
};

export default OverviewCard;
