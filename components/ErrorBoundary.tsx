import * as Sentry from "@sentry/react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { Component, ReactNode, useCallback } from "react";
import { Alert, DevSettings, Text, TouchableOpacity } from "react-native";
import RNRestart from "react-native-restart";
import { SafeAreaView } from "react-native-safe-area-context";
import { Box } from "./ui/box";
import { Center } from "./ui/center";

interface ErrorBoundaryProps {
  children: ReactNode;
  FallbackComponent?: React.ComponentType<{ resetError?: () => void }>;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
    Sentry.captureException(error);
  }

  resetError = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError && this.state.error) {
      const FallbackComponent = this.props.FallbackComponent || DefaultFallback;
      return <FallbackComponent resetError={this.resetError} />;
    }
    return this.props.children;
  }
}

const DefaultFallback = ({ resetError }: { resetError?: () => void }) => {
  const router = useRouter();

  const handleRestartApp = useCallback(() => {
    Alert.alert("Restart App", "Are you sure you want to restart the app?", [
      {
        text: "Cancel",
        style: "cancel",
      },
      {
        text: "Restart",
        style: "destructive",
        onPress: () => {
          try {
            if (resetError) {
              resetError();
            }

            RNRestart.Restart();
          } catch (error) {
            try {
              DevSettings.reload();
            } catch (devError) {
              console.error("Failed to restart app:", error);
              Alert.alert(
                "Restart Failed",
                "Unable to restart the app automatically. Please close and reopen the app manually.",
                [
                  {
                    text: "OK",
                    onPress: () => {
                      if (router) {
                        router.push("/project");
                      }
                    },
                  },
                ],
              );
            }
          }
        },
      },
    ]);
  }, [router, resetError]);

  return (
    <SafeAreaView className="flex-1">
      <Center className="flex-1 justify-center items-center">
        <Image
          source={require("@/assets/images/error.png")}
          style={{ width: 375, height: 375 }}
        />
        <Box className="w-full gap-y-4 items-center justify-between">
          <Box className="my-8">
            <Text className="text-center text-3xl font-bold mb-4">Oops...</Text>
            <Text className="text-center text-base max-w-[220px]">
              Something went wrong.
            </Text>
            <Text className="text-center text-base max-w-[220px]">
              Please restart the app while we address the issue.
            </Text>
          </Box>
          <Center className="gap-y-4 mb-4 w-full">
            <TouchableOpacity
              onPress={handleRestartApp}
              style={{ backgroundColor: "#1B3E72" }}
              className="w-[80%] rounded-full p-4"
            >
              <Text className="text-center text-medium font-semibold text-white">
                Restart App
              </Text>
            </TouchableOpacity>
          </Center>
        </Box>
      </Center>
    </SafeAreaView>
  );
};

export default ErrorBoundary;
