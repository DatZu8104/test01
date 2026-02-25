import LottieView from "lottie-react-native";
import { StyleSheet } from "react-native";
import { Box } from "./ui/box";

type LoadingIndicatorProps = {
  hideOverlay?: boolean;
  overlay?: boolean; //overlay only
  mode?: "light" | "dark";
  size?: number;
  backgroundColor?: string;
  overlayBackgroundColor?: string; // Background color for overlay mode
  testID?: string;
};
const LoadingIndicator = ({
  hideOverlay = false,
  overlay = false,
  mode = "dark",
  size = 60,
  backgroundColor = "bg-primary-0",
  overlayBackgroundColor = "rgba(0, 0, 0, 0.2)",
  testID,
}: LoadingIndicatorProps) => {
  // Mode 1: Only show icon (hideOverlay=true)
  if (hideOverlay) {
    return (
      <LottieView
        source={require("../assets/animations/loading-dark.json")}
        style={{ width: size, height: size }}
        autoPlay
        loop
      />
    );
  }

  // Mode 2: Overlay mode (overlay=true) - show loading on top of content
  if (overlay) {
    return (
      <Box
        testID={testID}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: overlayBackgroundColor,
          justifyContent: "center",
          alignItems: "center",
          zIndex: 1000,
        }}
      >
        <LottieView
          source={
            mode === "light"
              ? require("../assets/animations/loading-light.json")
              : require("../assets/animations/loading-dark.json")
          }
          style={{ width: size, height: size }}
          autoPlay
          loop
        />
      </Box>
    );
  }

  // Mode 3: Full screen mode (default) - hide content completely
  return (
    <Box
      className={`flex-1 items-center justify-center ${backgroundColor} w-full h-full`}
      style={styles.container}
    >
      {mode === "light" ? (
        <LottieView
          source={require("../assets/animations/loading-light.json")}
          style={{ width: size, height: size }}
          autoPlay
          loop
        />
      ) : (
        <LottieView
          source={require("../assets/animations/loading-dark.json")}
          style={{ width: size, height: size }}
          autoPlay
          loop
        />
      )}
    </Box>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    // backgroundColor: "rgba(0, 0, 0, 0.3)",
    justifyContent: "center",
    alignItems: "center",
  },
});

export default LoadingIndicator;
