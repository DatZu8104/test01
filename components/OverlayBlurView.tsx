import { BlurView } from "expo-blur";
import { useEffect } from "react";
import { StyleSheet } from "react-native";

const OverlayBlurView = ({
  intensity = 30,
  children,
  onClose,
}: {
  intensity?: number;
  children?: React.ReactNode;
  onClose?: () => void;
}) => {
  useEffect(() => {
    return () => {
      onClose?.();
    };
  }, []);
  return (
    <BlurView
      experimentalBlurMethod="dimezisBlurView"
      intensity={intensity}
      style={styles.container}
    >
      {children}
    </BlurView>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
  },
});

export default OverlayBlurView;
