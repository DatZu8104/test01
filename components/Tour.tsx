import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Dimensions, Modal, TouchableOpacity, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

interface TourStep {
  targetRef: React.RefObject<View>;
  title: string;
  description: string;
  placement?: "top" | "bottom" | "left" | "right";
}

interface TourProps {
  steps: TourStep[];
  isVisible: boolean;
  onComplete: () => void;
}

const Tour = ({ steps, isVisible, onComplete }: TourProps) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [stepLayout, setStepLayout] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [tooltipLayout, setTooltipLayout] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const opacity = useSharedValue(0);
  const tooltipOpacity = useSharedValue(0);

  useEffect(() => {
    if (isVisible && steps.length > 0) {
      opacity.value = withSpring(1);
      // Delay measurement to ensure refs are mounted
      setTimeout(() => {
        measureTarget();
      }, 100);
    } else {
      opacity.value = 0;
    }
  }, [isVisible, currentStep]);

  useEffect(() => {
    if (stepLayout) {
      tooltipOpacity.value = withSpring(1);
    }
  }, [stepLayout]);

  const measureTarget = () => {
    const step = steps[currentStep];
    if (step?.targetRef?.current) {
      // Use requestAnimationFrame to ensure layout is complete
      requestAnimationFrame(() => {
        step.targetRef.current?.measureInWindow((x, y, width, height) => {
          if (width > 0 && height > 0) {
            setStepLayout({ x, y, width, height });
          } else {
            // Retry if measurement failed
            setTimeout(() => {
              step.targetRef.current?.measureInWindow((x, y, width, height) => {
                if (width > 0 && height > 0) {
                  setStepLayout({ x, y, width, height });
                }
              });
            }, 100);
          }
        });
      });
    }
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      tooltipOpacity.value = 0;
      setTimeout(() => {
        setCurrentStep(currentStep + 1);
      }, 200);
    } else {
      handleComplete();
    }
  };

  const handleComplete = () => {
    tooltipOpacity.value = 0;
    opacity.value = 0;
    setTimeout(() => {
      onComplete();
      setCurrentStep(0);
      setStepLayout(null);
    }, 300);
  };

  const animatedBackdropStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  const animatedTooltipStyle = useAnimatedStyle(() => ({
    opacity: tooltipOpacity.value,
  }));

  const { t } = useTranslation("project");
  const isLastStep = currentStep === steps.length - 1;

  if (!isVisible || steps.length === 0 || !stepLayout) {
    return null;
  }

  const step = steps[currentStep];
  const placement = step.placement || "top";

  // Calculate tooltip position based on placement
  let tooltipLeft = 0;
  let tooltipTop = 0;
  let arrowLeft = 0;
  let arrowTop = 0;

  const TOOLTIP_WIDTH = 220;
  const TOOLTIP_HEIGHT = 120;
  const ARROW_SIZE = 8;
  const SPACING = 8;

  switch (placement) {
    case "top":
      tooltipLeft = stepLayout.x + stepLayout.width / 2 - TOOLTIP_WIDTH / 2;
      tooltipTop = stepLayout.y - TOOLTIP_HEIGHT - SPACING - ARROW_SIZE;
      arrowLeft = TOOLTIP_WIDTH / 2 - ARROW_SIZE / 2;
      arrowTop = TOOLTIP_HEIGHT;
      break;
    case "bottom":
      tooltipLeft = stepLayout.x + stepLayout.width / 2 - TOOLTIP_WIDTH / 2;
      tooltipTop = stepLayout.y + stepLayout.height + SPACING + ARROW_SIZE;
      arrowLeft = TOOLTIP_WIDTH / 2 - ARROW_SIZE / 2;
      arrowTop = -ARROW_SIZE;
      break;
    case "left":
      tooltipLeft = stepLayout.x - TOOLTIP_WIDTH - SPACING - ARROW_SIZE;
      tooltipTop = stepLayout.y + stepLayout.height / 2 - TOOLTIP_HEIGHT / 2;
      arrowLeft = TOOLTIP_WIDTH;
      arrowTop = TOOLTIP_HEIGHT / 2 - ARROW_SIZE / 2;
      break;
    case "right":
      tooltipLeft = stepLayout.x + stepLayout.width + SPACING + ARROW_SIZE;
      tooltipTop = stepLayout.y + stepLayout.height / 2 - TOOLTIP_HEIGHT / 2;
      arrowLeft = -ARROW_SIZE;
      arrowTop = TOOLTIP_HEIGHT / 2 - ARROW_SIZE / 2;
      break;
  }

  // Ensure tooltip stays within screen bounds
  if (tooltipLeft < 16) tooltipLeft = 16;
  if (tooltipLeft + TOOLTIP_WIDTH > SCREEN_WIDTH - 16) {
    tooltipLeft = SCREEN_WIDTH - TOOLTIP_WIDTH - 16;
  }
  if (tooltipTop < 16) tooltipTop = 16;
  if (tooltipTop + TOOLTIP_HEIGHT > SCREEN_HEIGHT - 16) {
    tooltipTop = SCREEN_HEIGHT - TOOLTIP_HEIGHT - 16;
  }

  // Calculate highlight region (hole in overlay)
  // Add some padding to ensure the button is fully visible and highlighted
  const PADDING = 4;
  const highlightX = Math.max(0, stepLayout.x - PADDING);
  const highlightY = Math.max(0, stepLayout.y - PADDING);
  const highlightWidth = stepLayout.width + PADDING * 2;
  const highlightHeight = stepLayout.height + PADDING * 2;

  return (
    <Modal
      transparent
      visible={isVisible}
      animationType="none"
      onRequestClose={handleComplete}
      style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}
    >
      <Animated.View
        style={[
          {
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderRadius: 12,
          },
          animatedBackdropStyle,
        ]}
      >
        {/* SVG-like overlay with hole */}
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderRadius: 12,
          }}
          pointerEvents="none"
        >
          {/* Top overlay */}
          {highlightY > 0 && (
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: highlightY,
                backgroundColor: "rgba(0, 0, 0, 0.5)",
              }}
            />
          )}
          {/* Bottom overlay */}
          {highlightY + highlightHeight < SCREEN_HEIGHT && (
            <View
              style={{
                position: "absolute",
                top: highlightY + highlightHeight,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: "rgba(0, 0, 0, 0.5)",
              }}
            />
          )}
          {/* Left overlay */}
          {highlightX > 0 && (
            <View
              style={{
                position: "absolute",
                top: highlightY,
                left: 0,
                width: highlightX,
                height: highlightHeight,
                backgroundColor: "rgba(0, 0, 0, 0.5)",
              }}
            />
          )}
          {/* Right overlay */}
          {highlightX + highlightWidth < SCREEN_WIDTH && (
            <View
              style={{
                position: "absolute",
                top: highlightY,
                left: highlightX + highlightWidth,
                right: 0,
                height: highlightHeight,
                backgroundColor: "rgba(0, 0, 0, 0.5)",
              }}
            />
          )}
        </View>

        {/* Highlight border around the element */}
        <View
          style={{
            position: "absolute",
            left: highlightX,
            top: highlightY,
            width: highlightWidth,
            height: highlightHeight,

            borderRadius: 12,
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.5,
            shadowRadius: 8,
            elevation: 8,
          }}
          pointerEvents="none"
        />

        {/* Tooltip */}
        <Animated.View
          style={[
            {
              position: "absolute",
              left: tooltipLeft,
              top: tooltipTop,
              width: TOOLTIP_WIDTH,
              minHeight: TOOLTIP_HEIGHT,
              backgroundColor: "white",
              borderRadius: 12,
              padding: 16,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.25,
              shadowRadius: 8,
              elevation: 8,
            },
            animatedTooltipStyle,
          ]}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            setTooltipLayout({ width, height });
          }}
        >
          {/* Arrow */}
          {placement === "top" && (
            <View
              style={{
                position: "absolute",
                left: arrowLeft,
                top: arrowTop,
                width: 0,
                height: 0,
                borderLeftWidth: ARROW_SIZE / 2,
                borderRightWidth: ARROW_SIZE / 2,
                borderTopWidth: ARROW_SIZE,
                borderLeftColor: "transparent",
                borderRightColor: "transparent",
                borderTopColor: "white",
              }}
            />
          )}
          {placement === "bottom" && (
            <View
              style={{
                position: "absolute",
                left: arrowLeft,
                top: arrowTop,
                width: 0,
                height: 0,
                borderLeftWidth: ARROW_SIZE / 2,
                borderRightWidth: ARROW_SIZE / 2,
                borderBottomWidth: ARROW_SIZE,
                borderLeftColor: "transparent",
                borderRightColor: "transparent",
                borderBottomColor: "white",
              }}
            />
          )}
          {placement === "left" && (
            <View
              style={{
                position: "absolute",
                left: arrowLeft,
                top: arrowTop,
                width: 0,
                height: 0,
                borderTopWidth: ARROW_SIZE / 2,
                borderBottomWidth: ARROW_SIZE / 2,
                borderLeftWidth: ARROW_SIZE,
                borderTopColor: "transparent",
                borderBottomColor: "transparent",
                borderLeftColor: "white",
              }}
            />
          )}
          {placement === "right" && (
            <View
              style={{
                position: "absolute",
                left: arrowLeft,
                top: arrowTop,
                width: 0,
                height: 0,
                borderTopWidth: ARROW_SIZE / 2,
                borderBottomWidth: ARROW_SIZE / 2,
                borderRightWidth: ARROW_SIZE,
                borderTopColor: "transparent",
                borderBottomColor: "transparent",
                borderRightColor: "white",
              }}
            />
          )}
          {/* Arrow border shadow */}
          {placement === "top" && (
            <View
              style={{
                position: "absolute",
                left: arrowLeft - 0.5,
                top: arrowTop + ARROW_SIZE,
                width: 0,
                height: 0,
                borderLeftWidth: ARROW_SIZE / 2 + 0.5,
                borderRightWidth: ARROW_SIZE / 2 + 0.5,
                borderTopWidth: ARROW_SIZE + 1,
                borderLeftColor: "transparent",
                borderRightColor: "transparent",
                borderTopColor: "#E5E5E5",
              }}
            />
          )}
          {placement === "bottom" && (
            <View
              style={{
                position: "absolute",
                left: arrowLeft - 0.5,
                top: arrowTop - 1,
                width: 0,
                height: 0,
                borderLeftWidth: ARROW_SIZE / 2 + 0.5,
                borderRightWidth: ARROW_SIZE / 2 + 0.5,
                borderBottomWidth: ARROW_SIZE + 1,
                borderLeftColor: "transparent",
                borderRightColor: "transparent",
                borderBottomColor: "#E5E5E5",
              }}
            />
          )}

          <Text className="text-typography-0 text-center font-bold text-lg mb-2">
            {step.title}
          </Text>
          <Text className="text-typography-500 text-center text-sm mb-4">
            {step.description}
          </Text>

          <HStack className="justify-between items-center">
            <Text className="text-typography-400 text-xs">
              {currentStep + 1}/{steps.length}
            </Text>
            <TouchableOpacity
              onPress={handleNext}
              className="bg-[#1B3E72] px-7 py-1 rounded-lg"
            >
              <Text className="text-white text-[12px]">
                {isLastStep ? t("tour.done") : t("tour.next")}
              </Text>
            </TouchableOpacity>
          </HStack>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

export default Tour;
