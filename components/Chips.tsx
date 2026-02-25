import classNames from "classnames";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  TouchableOpacity,
  View,
} from "react-native";

import { HStack } from "./ui/hstack";
import { Icon } from "./ui/icon";
import { Text } from "./ui/text";

export type ChipItem = {
  label: string;
  value: string;
  count?: number;
  icon?: React.ComponentType<any>;
};

export const Chip = ({
  children,
  isActive,
  onPress,
  icon: IconComponent,
  onLayout,
  style,
}: {
  children: React.ReactNode;
  isActive?: boolean;
  onPress: () => void;
  icon?: React.ComponentType<any>;
  onLayout?: (event: LayoutChangeEvent) => void;
  style?: any;
}) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      onLayout={onLayout}
      style={style}
      className={classNames({
        "py-1 h-9 px-3 rounded-full items-center justify-center flex-row gap-1.5": true,
      })}
    >
      {IconComponent && (
        <Icon
          as={IconComponent}
          className={classNames({
            "color-info-800": isActive,
            "color-typography-500": !isActive,
          })}
          style={{ width: 18, height: 18 }}
        />
      )}
      <Text
        numberOfLines={1}
        className={classNames({
          "color-info-800": isActive,
          "color-typography-500": !isActive,
          "text-base": true,
          "font-medium": isActive,
        })}
        size="lg"
      >
        {children}
      </Text>
    </TouchableOpacity>
  );
};

const Chips = ({
  items,
  activeValue,
  onPress,
  className = "",
}: {
  items: ChipItem[];
  activeValue: string;
  onPress: (item: ChipItem) => void;
  className?: string;
}) => {
  const [chipHeight, setChipHeight] = useState(30);
  const [chipWidth, setChipWidth] = useState(0);
  const animatedValue = useRef(new Animated.Value(0)).current;
  const animatedWidth = useRef(new Animated.Value(0)).current;
  const currentXRef = useRef(0);
  const currentWidthRef = useRef(0);
  const isInitialized = useRef(false);

  const gap = 4;

  const calculatePosition = useCallback(
    (index: number) => {
      return index * (chipWidth + gap);
    },
    [chipWidth, gap],
  );

  useEffect(() => {
    const activeIndex = items.findIndex((item) => item.value === activeValue);
    if (activeIndex === -1 || chipWidth <= 0) return;

    const xPosition = calculatePosition(activeIndex);

    if (
      Math.abs(currentXRef.current - xPosition) > 0.5 ||
      Math.abs(currentWidthRef.current - chipWidth) > 0.5
    ) {
      const overshoot = 2;
      const direction = xPosition > currentXRef.current ? 1 : -1;

      const overshootX = xPosition + direction * overshoot;

      Animated.sequence([
        Animated.parallel([
          Animated.timing(animatedValue, {
            toValue: overshootX,
            duration: 300,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
          Animated.timing(animatedWidth, {
            toValue: chipWidth,
            duration: 300,
            useNativeDriver: false,
          }),
        ]),

        Animated.timing(animatedValue, {
          toValue: xPosition,
          duration: 300,
          easing: Easing.out(Easing.back(1.5)),
          useNativeDriver: false,
        }),
      ]).start(() => {
        currentXRef.current = xPosition;
        currentWidthRef.current = chipWidth;
      });
    }
  }, [
    activeValue,
    items,
    animatedValue,
    animatedWidth,
    calculatePosition,
    chipWidth,
  ]);

  const handleChipLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;

    if (height > 0 && height !== chipHeight) {
      setChipHeight(height);
    }

    if (width > 0 && width !== chipWidth) {
      setChipWidth(width);
    }

    if (width > 0 && !isInitialized.current) {
      const activeIndex = items.findIndex((item) => item.value === activeValue);
      if (activeIndex >= 0) {
        const xPosition = activeIndex * (width + gap);
        animatedValue.setValue(xPosition);
        animatedWidth.setValue(width);
        currentXRef.current = xPosition;
        currentWidthRef.current = width;
        isInitialized.current = true;
      }
    }
  };

  return (
    <View style={{ minHeight: chipHeight > 0 ? chipHeight : undefined }}>
      <HStack
        className={classNames({
          "gap-1 relative": true,
          [className]: !!className,
        })}
        style={{ minHeight: chipHeight > 0 ? chipHeight : undefined }}
      >
        {chipWidth > 0 && (
          <Animated.View
            style={{
              position: "absolute",
              left: animatedValue,
              width: animatedWidth,
              height: chipHeight,
              top: 0,
              backgroundColor: "#C7EBFC", // rgb(199, 235, 252) - info-50
              borderRadius: 9999,
              zIndex: -1,
            }}
            pointerEvents="none"
          />
        )}
        {items.map(({ label, value, icon }, index) => (
          <Chip
            key={value}
            onPress={() => onPress({ label, value, icon })}
            isActive={activeValue === value}
            icon={icon}
            onLayout={index === 0 ? handleChipLayout : undefined}
            style={{ flex: 1 }}
          >
            {label}
          </Chip>
        ))}
      </HStack>
    </View>
  );
};

export default Chips;
