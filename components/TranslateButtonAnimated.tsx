import { Languages as LanguagesIcon } from "lucide-react-native";
import React, { useEffect } from "react";
import { TouchableOpacity } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";

import { Box } from "@/components/ui/box";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";

interface TranslateButtonAnimatedProps {
  onPress: () => void;
  translateText: string;
}

export default function TranslateButtonAnimated({
  onPress,
  translateText,
}: TranslateButtonAnimatedProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      600,
      withSpring(1, {
        damping: 15,
        stiffness: 50,
        mass: 1,
      }),
    );
  }, []);

  const containerAnimatedStyle = useAnimatedStyle(() => {
    const scale = interpolate(
      progress.value,
      [0, 0.2],
      [0, 1],
      Extrapolation.CLAMP,
    );
    const opacity = interpolate(
      progress.value,
      [0, 0.2],
      [0, 1],
      Extrapolation.CLAMP,
    );

    return {
      display: progress.value === 0 ? "none" : "flex",
      transform: [{ scale }],
      opacity,
    };
  });

  const iconAnimatedStyle = useAnimatedStyle(() => {
    const translateY = interpolate(
      progress.value,
      [0.3, 0.7],
      [3, 0],
      Extrapolation.CLAMP,
    );
    const translateX = interpolate(
      progress.value,
      [0.8, 1],
      [15, 0],
      Extrapolation.CLAMP,
    );

    return {
      transform: [{ translateY }, { translateX }],
    };
  });

  const textAnimatedStyle = useAnimatedStyle(() => {
    const translateX = interpolate(
      progress.value,
      [0.8, 1],
      [15, 0],
      Extrapolation.CLAMP,
    );

    const opacity = interpolate(
      progress.value,
      [0.8, 1],
      [0, 1],
      Extrapolation.CLAMP,
    );

    return {
      opacity,
      transform: [{ translateX }],
    };
  });

  return (
    <Animated.View style={containerAnimatedStyle}>
      <Box className="flex-col gap-1">
        <Animated.View style={textAnimatedStyle}>
          <Box className="h-[1px] bg-[#342c2c20] w-full" />
        </Animated.View>
        <TouchableOpacity
          onPress={onPress}
          className="flex-row items-center justify-center gap-1 mt-1"
        >
          <Animated.View style={iconAnimatedStyle}>
            <Icon as={LanguagesIcon} className="text-info-500" />
          </Animated.View>
          <Animated.View style={textAnimatedStyle}>
            <Text className="text-info-500 text-sm font-medium">
              {translateText}
            </Text>
          </Animated.View>
        </TouchableOpacity>
      </Box>
    </Animated.View>
  );
}
