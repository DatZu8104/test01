import React, { ReactNode, useEffect, useRef } from "react";
import { Animated, Modal, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import CopyCheckSVG from "@/components/svg/CopyCheck";
import { Text } from "@/components/ui/text";
import type { ToastType } from "@/hooks/useCustomToast";

interface CustomToastProps {
  visible: boolean;
  message: string;
  duration?: number;
  onHide?: () => void;
  icon?: ReactNode;
  type?: ToastType;
  noPadding?: boolean;
}

const CustomToast = ({
  visible,
  message,
  duration = 3000,
  onHide,
  icon,
  type = "default",
  noPadding = false,
}: CustomToastProps) => {
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-20)).current;
  const onHideRef = useRef(onHide);

  useEffect(() => {
    onHideRef.current = onHide;
  }, [onHide]);

  useEffect(() => {
    if (visible) {
      // Show animation
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();

      // Hide animation after duration
      const timer = setTimeout(() => {
        Animated.parallel([
          Animated.timing(opacity, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(translateY, {
            toValue: -20,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start(() => {
          onHideRef.current?.();
        });
      }, duration);

      return () => clearTimeout(timer);
    } else {
      // Reset immediately when hidden
      opacity.setValue(0);
      translateY.setValue(-20);
    }
  }, [visible, duration, opacity, translateY]);

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      statusBarTranslucent
    >
      <View
        style={[
          styles.container,
          { top: !noPadding ? insets.top + 20 : insets.top },
        ]}
        pointerEvents="none"
      >
        <Animated.View
          style={[
            styles.toast,
            type === "error" && styles.toastError,
            {
              opacity,
              transform: [{ translateY }],
            },
          ]}
        >
          <Text
            style={[styles.message, type === "error" && styles.messageError]}
          >
            {message}
          </Text>
          {type === "default" && (
            <View style={styles.iconContainer}>
              {icon || <CopyCheckSVG size={20} color="#4A4A4A" />}
            </View>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 9999,
  },
  toast: {
    backgroundColor: "#FFFFFF",
    borderRadius: 1000,
    paddingHorizontal: 24,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    maxWidth: "90%",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  toastError: {
    backgroundColor: "#E63535",
    borderRadius: 1000,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  message: {
    fontSize: 16,
    color: "#404040",
    fontWeight: "500",
    textAlign: "center",
  },
  messageError: {
    color: "#FFFFFF",
  },
  iconContainer: {
    marginLeft: 10,
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default CustomToast;
