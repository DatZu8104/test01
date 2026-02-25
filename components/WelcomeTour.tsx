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
import Svg, { Defs, Mask, Rect } from "react-native-svg";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

interface TourStep {
  targetRef?: React.RefObject<View>;
  title: string;
  description: string;
  hint?: string;
  placement?: "top" | "bottom" | "left" | "right";
  arrowPosition: number;
  customPadding?: { horizontal?: number; vertical?: number };
}

interface TourProps {
  steps: TourStep[];
  isVisible: boolean;
  onComplete: () => void;
}

const WelcomeTour = ({ steps, isVisible, onComplete }: TourProps) => {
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
  const overlayOpacity = useSharedValue(1);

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
      overlayOpacity.value = withSpring(1);
      tooltipOpacity.value = withSpring(1);
    }
  }, [stepLayout]);

  const measureTarget = () => {
    const step = steps[currentStep];
    if (step?.targetRef?.current) {
      // Use requestAnimationFrame to ensure layout is complete
      requestAnimationFrame(() => {
        step.targetRef?.current?.measureInWindow((x, y, width, height) => {
          if (width > 0 && height > 0) {
            setStepLayout({ x, y, width, height });
          } else {
            // Retry if measurement failed
            setTimeout(() => {
              step.targetRef?.current?.measureInWindow(
                (x, y, width, height) => {
                  if (width > 0 && height > 0) {
                    setStepLayout({ x, y, width, height });
                  }
                },
              );
            }, 100);
          }
        });
      });
    } else {
      // No targetRef, show modal at center
      setStepLayout({
        x: SCREEN_WIDTH / 2,
        y: SCREEN_HEIGHT / 2,
        width: 0,
        height: 0,
      });
    }
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      tooltipOpacity.value = 0;
      overlayOpacity.value = 0;
      setTimeout(() => {
        setCurrentStep(currentStep + 1);
      }, 150);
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

  const animatedOverlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const { t } = useTranslation("project");
  const isLastStep = currentStep === steps.length - 1;

  if (!isVisible || steps.length === 0 || !stepLayout) {
    return null;
  }

  const step = steps[currentStep];
  const placement = step.placement || "top";
  const hasTarget = stepLayout && stepLayout.width > 0 && stepLayout.height > 0;

  // Calculate tooltip position based on placement
  let tooltipLeft = 0;
  let tooltipTop = 0;
  let arrowLeft = 0;
  let arrowTop = 0;

  const TOOLTIP_WIDTH = 220;
  const TOOLTIP_HEIGHT = 120;
  const ARROW_SIZE = 13;
  const SPACING = 20;

  if (hasTarget) {
    switch (placement) {
      case "top":
        tooltipLeft = stepLayout.x + stepLayout.width / 2 - TOOLTIP_WIDTH / 2;
        tooltipTop = stepLayout.y / 1.1 - TOOLTIP_HEIGHT - SPACING - ARROW_SIZE;
        arrowLeft = TOOLTIP_WIDTH / step.arrowPosition - ARROW_SIZE / 2;
        arrowTop = TOOLTIP_HEIGHT * 1.36;
        break;
      case "bottom":
        tooltipLeft = stepLayout.x + stepLayout.width / 2 - TOOLTIP_WIDTH / 2;
        tooltipTop = stepLayout.y + stepLayout.height + SPACING + ARROW_SIZE;
        arrowLeft = TOOLTIP_WIDTH / step.arrowPosition - ARROW_SIZE / 2;
        arrowTop = -ARROW_SIZE;
        break;
      case "left":
        tooltipLeft = stepLayout.x - TOOLTIP_WIDTH - SPACING - ARROW_SIZE;
        tooltipTop = stepLayout.y + stepLayout.height / 2 - TOOLTIP_HEIGHT / 2;
        arrowLeft = TOOLTIP_WIDTH;
        arrowTop = TOOLTIP_HEIGHT / step.arrowPosition - ARROW_SIZE / 2;
        break;
      case "right":
        tooltipLeft = stepLayout.x + stepLayout.width + SPACING + ARROW_SIZE;
        tooltipTop = stepLayout.y + stepLayout.height / 2 - TOOLTIP_HEIGHT / 2;
        arrowLeft = -ARROW_SIZE;
        arrowTop = TOOLTIP_HEIGHT / step.arrowPosition - ARROW_SIZE / 2;
        break;
    }
  } else {
    // Center the tooltip on screen
    tooltipLeft = SCREEN_WIDTH / 2 - TOOLTIP_WIDTH / 2;
    tooltipTop = SCREEN_HEIGHT / 2 - TOOLTIP_HEIGHT / 2;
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
  const PADDING = 6;
  const horizontalPadding = step.customPadding?.horizontal ?? PADDING;
  const verticalPadding = step.customPadding?.vertical ?? PADDING;
  const highlightX =
    hasTarget && stepLayout ? Math.max(0, stepLayout.x - horizontalPadding) : 0;
  const highlightY =
    hasTarget && stepLayout ? Math.max(0, stepLayout.y - verticalPadding) : 0;
  const highlightWidth =
    hasTarget && stepLayout ? stepLayout.width + horizontalPadding * 2 : 0;
  const highlightHeight =
    hasTarget && stepLayout ? stepLayout.height + verticalPadding * 2 : 0;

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
        {/* SVG overlay with rounded hole */}
        <Animated.View
          style={[
            { position: "absolute", top: 0, left: 0 },
            animatedOverlayStyle,
          ]}
        >
          <Svg width={SCREEN_WIDTH} height={SCREEN_HEIGHT} pointerEvents="none">
            <Defs>
              <Mask id="mask">
                {/* White background (visible area) */}
                <Rect
                  x="0"
                  y="0"
                  width={SCREEN_WIDTH}
                  height={SCREEN_HEIGHT}
                  fill="white"
                />
                {/* Black rounded rectangle (transparent hole) */}
                <Rect
                  x={highlightX}
                  y={highlightY}
                  width={highlightWidth}
                  height={highlightHeight}
                  rx={12}
                  ry={12}
                  fill="black"
                />
              </Mask>
            </Defs>
            {/* Apply mask to create overlay with hole */}
            <Rect
              x="0"
              y="0"
              width={SCREEN_WIDTH}
              height={SCREEN_HEIGHT}
              fill="rgba(0, 0, 0, 0.5)"
              mask="url(#mask)"
            />
          </Svg>
        </Animated.View>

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
          {hasTarget && placement === "top" && (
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
          {hasTarget && placement === "bottom" && (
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
          {hasTarget && placement === "left" && (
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
          {hasTarget && placement === "right" && (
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
          {hasTarget && placement === "top" && (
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
                borderTopColor: "white",
              }}
            />
          )}
          {hasTarget && placement === "bottom" && (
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
                borderBottomColor: "white",
              }}
            />
          )}

          <Text className="text-typography-0 text-center font-bold text-lg mb-2">
            {step.title}
          </Text>
          <Text className="text-typography-700 text-center text-sm mb-4">
            {step.description}
          </Text>
          {step.hint && (
            <Text className="text-typography-600 text-center text-xs mb-4">
              {step.hint}
            </Text>
          )}

          <HStack className="justify-center items-center mb-2">
            <TouchableOpacity
              onPress={handleNext}
              className="bg-[#1B3E72] px-7 py-1 rounded-xl"
            >
              <Text className="text-white text-[14px] font-bold">
                {isLastStep ? t("tour.done") : t("tour.next")}
              </Text>
            </TouchableOpacity>
          </HStack>
          {!isLastStep && (
            <HStack className="justify-center items-center">
              <TouchableOpacity onPress={handleComplete}>
                <Text className="text-typography-600 text-[12px] underline">
                  Skip tutorial
                </Text>
              </TouchableOpacity>
            </HStack>
          )}
        </Animated.View>
      </Animated.View>
    </Modal>
  );
};

export default WelcomeTour;
