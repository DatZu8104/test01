import { LinearGradient } from "expo-linear-gradient";
import LottieView from "lottie-react-native";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StatusBar, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { AccountCreationProgress } from "@/recoil/accountCreationProgressState";

interface AccountSetupProps {
  progress?: AccountCreationProgress;
}

const AccountSetup = ({ progress }: AccountSetupProps) => {
  const { t } = useTranslation("common");
  const insets = useSafeAreaInsets();

  const [displayProgress, setDisplayProgress] = useState(0);
  const [displayMessage, setDisplayMessage] = useState(
    t("accountSetup.progress.settingAccount"),
  );

  const animationRef = useRef<NodeJS.Timeout | null>(null);
  const lastTargetRef = useRef(0);

  const targetPercentage = progress?.percentage || 0;
  const targetMessage =
    progress?.message || t("accountSetup.progress.settingAccount");

  // Single unified animation loop - ALWAYS moving, never stops
  useEffect(() => {
    if (animationRef.current) {
      clearInterval(animationRef.current);
    }

    // Update message when target changes
    if (targetPercentage !== lastTargetRef.current && targetPercentage > 0) {
      setTimeout(() => setDisplayMessage(targetMessage), 200);
      lastTargetRef.current = targetPercentage;
    }

    animationRef.current = setInterval(() => {
      setDisplayProgress((current) => {
        // Hard stop at 100%
        if (current >= 99.9) return 100;

        // Dynamic ceiling - always leaves room to keep moving
        // Stays ~15% ahead of target, capped at 95 (until target is 100)
        const ceiling =
          targetPercentage >= 100
            ? 100
            : Math.min(Math.max(targetPercentage, current) + 15, 95);

        if (current >= ceiling) return current;

        let speed: number;
        const distanceToTarget = targetPercentage - current;

        if (distanceToTarget > 30) {
          // Very far behind - fast catch-up
          speed = 1.2;
        } else if (distanceToTarget > 10) {
          // Behind - moderate speed
          speed = 0.6;
        } else if (distanceToTarget > 0) {
          // Close to target - ease in
          speed = 0.3;
        } else {
          // At or past target - slow crawl until next update
          // This is the key: we DON'T stop, we just slow down
          speed = 0.08;
        }

        return Math.min(current + speed, ceiling);
      });
    }, 50);

    return () => {
      if (animationRef.current) clearInterval(animationRef.current);
    };
  }, [targetPercentage, targetMessage]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current) clearInterval(animationRef.current);
    };
  }, []);

  const roundedProgress = Math.min(Math.round(displayProgress), 100);

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="transparent"
        translucent
      />
      <LinearGradient
        colors={["rgba(190, 202, 229, 0.25)", "rgba(44, 106, 198, 0.25)"]}
        locations={[0.0231, 0.9769]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.122, y: 0.993 }}
        style={styles.gradient}
      />
      <View
        className="flex-1 justify-center items-center px-6"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <View
          className="items-center justify-center w-full mb-8"
          style={{ minHeight: 120 }}
        >
          <Text className="text-3xl font-bold text-[#1B3E72] text-center leading-tight px-4">
            {displayMessage}
          </Text>
        </View>

        <View className="items-center justify-center mb-8">
          <LottieView
            source={require("@/assets/animations/welcome-animation-slow.json")}
            style={{ width: 350, height: 350 }}
            autoPlay
            loop
          />
        </View>

        {progress && (
          <View className="w-full px-6">
            <View className="h-3 bg-[#1B3E7220] rounded-full overflow-hidden mb-3">
              <View
                className="h-full bg-[#1B3E72] rounded-full"
                style={{ width: `${displayProgress}%` }}
              />
            </View>
            <Text className="text-center text-lg text-[#1B3E72] font-bold">
              {roundedProgress}%
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "rgba(190, 202, 229, 0.25)",
  },
  gradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});

export default AccountSetup;
