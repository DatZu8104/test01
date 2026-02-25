import React, { useEffect, useRef } from "react";
import { Animated, ViewStyle } from "react-native";

import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { VStack } from "@/components/ui/vstack";

interface SearchSkeletonProps {
  itemCount?: number;
}

interface SkeletonElementProps {
  style?: ViewStyle;
  width?: number | string;
  height?: number;
  borderRadius?: number;
  animatedValue: Animated.Value;
}

const SkeletonElement = ({
  style,
  width,
  height,
  borderRadius = 4,
  animatedValue,
}: SkeletonElementProps) => {
  const backgroundColor = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: ["#F2F1F1", "#EBEAEA"],
  });

  const baseStyle: Animated.AnimatedProps<ViewStyle> = {
    height,
    borderRadius,
    backgroundColor: backgroundColor as unknown as string,
  };

  // Handle width separately since it can be string or number
  if (typeof width === "string") {
    baseStyle.width = width as `${number}%`;
  } else if (width !== undefined) {
    baseStyle.width = width;
  }

  return <Animated.View style={[baseStyle, style]} />;
};

const SearchSkeletonItem = () => {
  const colorAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(colorAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: false,
        }),
        Animated.timing(colorAnim, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: false,
        }),
      ]),
    );

    animation.start();

    return () => {
      animation.stop();
    };
  }, [colorAnim]);

  return (
    <Box className="mt-3">
      <HStack className="gap-4 items-center overflow-hidden">
        {/* Avatar skeleton */}
        <SkeletonElement
          width={60}
          height={60}
          borderRadius={29}
          animatedValue={colorAnim}
        />

        {/* Content skeleton */}
        <Box className="flex-1">
          <HStack className="justify-between mb-2">
            {/* Title skeleton */}
            <SkeletonElement
              width={30}
              height={12}
              style={{ flex: 1, marginRight: 8 }}
              animatedValue={colorAnim}
            />
            {/* Timestamp skeleton */}
            <SkeletonElement width={35} height={12} animatedValue={colorAnim} />
          </HStack>
          {/* Message preview skeleton - 2 lines */}
          <VStack className="gap-2">
            <SkeletonElement
              width={223}
              height={12}
              animatedValue={colorAnim}
            />
            <SkeletonElement
              width={180}
              height={12}
              animatedValue={colorAnim}
            />
          </VStack>
        </Box>
      </HStack>
    </Box>
  );
};

const SearchSkeleton = ({ itemCount = 8 }: SearchSkeletonProps) => {
  return (
    <VStack>
      {Array.from({ length: itemCount }).map((_, index) => (
        <SearchSkeletonItem key={index} />
      ))}
    </VStack>
  );
};

export default SearchSkeleton;
