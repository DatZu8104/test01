import lightBgAnimation from "@/assets/animations/light-bg-animation.json";
import { Center } from "@/components/ui/center";
import { Heading } from "@/components/ui/heading";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { LinearGradient } from "expo-linear-gradient";
import LottieView from "lottie-react-native";
import React from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface WelcomeBackLoadingProps {
  userName?: string;
}

const WelcomeBackLoading = ({ userName }: WelcomeBackLoadingProps) => {
  const { t } = useTranslation("common");
  const safeAreaInsets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["rgba(190, 202, 229, 0.25)", "rgba(44, 106, 198, 0.25)"]}
        locations={[0.0231, 0.9769]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.122, y: 0.993 }}
        style={styles.gradient}
      />
      <Center className="flex-1">
        <VStack
          className="items-center justify-between gap-8 w-4/5 flex-1"
          style={{
            paddingTop: 80 + safeAreaInsets.top,
            paddingBottom: 80 + safeAreaInsets.bottom,
          }}
        >
          <VStack className="items-center gap-2">
            <Heading size="2xl" className="text-[#1B3E72] text-center">
              {t("welcomeBack.welcomeBack") || "Welcome Back,"}
            </Heading>
            {userName && (
              <Heading size="2xl" className="text-[#1B3E72] text-center">
                {userName}!
              </Heading>
            )}
          </VStack>

          {/* Lottie Animation */}
          <View style={styles.spinnerContainer}>
            <LottieView
              source={lightBgAnimation}
              autoPlay
              loop
              style={styles.spinnerImage}
            />
          </View>

          <Text className="text-[#1B3E72BF] text-center text-base">
            {t("welcomeBack.hangTight") ||
              "Hang tight while we pull your information together!"}
          </Text>
        </VStack>
      </Center>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF",
  },
  gradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  spinnerContainer: {
    width: 80,
    height: 80,
    justifyContent: "center",
    alignItems: "center",
  },
  spinnerWrapper: {
    width: 80,
    height: 80,
    justifyContent: "center",
    alignItems: "center",
  },
  spinnerImage: {
    width: 80,
    height: 80,
  },
});

export default WelcomeBackLoading;
