import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import CustomIcon from "./CustomIcon/CustomIcon";
import { Box } from "./ui/box";

const tertiary = require("@/tailwind.config").theme.extend.colors.tertiary["0"];

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedBox = Animated.createAnimatedComponent(Box);

const SPRING_CONFIG = {
  duration: 1200,
  overshootClamping: true,
  dampingRatio: 0.8,
};

export default function FAButton() {
  const isExpanded = useSharedValue(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const animatedStyles = useAnimatedStyle(() => {
    const moveValue = isExpanded.value ? 80 : 0;
    const translateValue = withSpring(-moveValue, SPRING_CONFIG);
    const delay = 1;

    const opacityValue = isExpanded.value ? 1 : 0;

    return {
      transform: [{ translateY: translateValue }],
      opacity: withDelay(delay, withTiming(opacityValue)),
    };
  });

  const handlePress = () => {
    const nextValue = !isExpanded.value;
    isExpanded.value = nextValue;
    setIsModalOpen(nextValue);
  };

  const plusIconStyle = useAnimatedStyle(() => {
    const moveValue = interpolate(Number(isExpanded.value), [0, 1], [0, 2]);
    const translateValue = withTiming(moveValue);
    const rotateValue = isExpanded.value ? "45deg" : "0deg";

    return {
      transform: [
        { translateX: translateValue },
        { rotate: withTiming(rotateValue) },
      ],
    };
  });

  return (
    <>
      <View style={[styles.buttonContainer]}>
        <AnimatedPressable
          onPress={() => {
            handlePress();
            router.push("/project/[id]/take-photo");
          }}
          style={[mainButtonStyles.button, isModalOpen && { paddingRight: 2 }]}
        >
          <CustomIcon name="camera" size={28} color={""} />
        </AnimatedPressable>
      </View>
    </>
  );
}

const mainButtonStyles = StyleSheet.create({
  button: {
    zIndex: 10,
    height: 54,
    width: 54,
    borderRadius: 100,
    backgroundColor: tertiary,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  },
  // content: {
  //   fontSize: 34,
  //   fontWeight: "300",
  //   color: "#f8f9ff",
  //   paddingBottom: 6,
  // },
});

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    zIndex: 9,
  },
  buttonContainer: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
  },
  shadow: {
    shadowColor: "#171717",
    shadowOffset: { width: -0.5, height: 3.5 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  content: {
    color: "#f8f9ff",
    fontWeight: 500,
  },
});
