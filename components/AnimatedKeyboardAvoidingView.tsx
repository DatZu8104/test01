import React, { useEffect } from "react";
import {
  Dimensions,
  Platform,
  View,
  ViewProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import useKeyboardHeight from "@/hooks/useKeyboardHeight";

interface AnimatedKeyboardAvoidingViewProps extends ViewProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

const AnimatedKAV = Animated.createAnimatedComponent(View);

const AnimatedKeyboardAvoidingView = ({
  children,
  style,
  ...rest
}: AnimatedKeyboardAvoidingViewProps) => {
  const keyboardHeight = useKeyboardHeight();
  const paddingBottom = useSharedValue(0);
  const { height: screenHeight } = Dimensions.get("screen");

  useEffect(() => {
    paddingBottom.value = withTiming(keyboardHeight, {
      duration: keyboardHeight > 0 ? 120 : 20,
    });
  }, [keyboardHeight, paddingBottom]);

  const animatedContainerStyle = useAnimatedStyle(() => {
    if (Platform.OS === "android") {
      return {
        height: screenHeight - paddingBottom.value,
        maxHeight: screenHeight - paddingBottom.value,
      };
    }

    return {
      paddingBottom: paddingBottom.value,
    };
  });

  return (
    <AnimatedKAV {...rest} style={[style, animatedContainerStyle]}>
      {children}
    </AnimatedKAV>
  );
};

export default AnimatedKeyboardAvoidingView;
