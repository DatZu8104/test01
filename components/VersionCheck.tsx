import useGetAppVersions from "@/hooks/react-query/useAppVersionCheck";
import { compareSemver } from "@/utils";
import Constants from "expo-constants";
import { useEffect } from "react";
import { Alert, Linking, Platform } from "react-native";

const VersionCheck = () => {
  const { data: appVersions, isLoading } = useGetAppVersions();

  const currentVersion = Constants.expoConfig?.version ?? "0.0.0";

  useEffect(() => {
    const appVersion = appVersions?.app_versions[0];

    if (isLoading || !appVersions) {
      return;
    }

    const latestVersion = appVersion?.latest_version ?? "0.0.0";
    const minimumVersion = appVersion?.minimum_version ?? "0.0.0";
    const isForceUpdate = appVersion?.force_update ?? false;

    // Check if current version is less than minimum version
    const isMinimumVersionGreaterThanCurrentVersion = compareSemver(
      minimumVersion,
      currentVersion,
    );

    // Check if current version is less than latest version
    const isLatestVersionGreaterThanCurrent = compareSemver(
      latestVersion,
      currentVersion,
    );

    // Check if versions are equal
    const isCurrentVersionEqualToLatest = currentVersion === latestVersion;
    const isCurrentVersionEqualToMinimum = currentVersion === minimumVersion;

    // Only show alert if:
    // 1. Minimum version is greater than current version (critical update needed)
    // 2. OR (Force update is enabled AND latest version is greater than current version)
    // Do NOT show if versions match
    const shouldShowAlert =
      isMinimumVersionGreaterThanCurrentVersion ||
      (isForceUpdate &&
        !isCurrentVersionEqualToLatest &&
        isLatestVersionGreaterThanCurrent);

    if (shouldShowAlert) {
      Alert.alert(
        "Update Required",
        appVersion?.message ||
          "A critical update is required to continue using the app.",
        [
          {
            text: "Update Now",
            onPress: () => {
              // Open the app store or download URL depending on the platform
              const storeUrl = Platform.select({
                ios: process.env.EXPO_PUBLIC_IOS_DOWNLOAD_URL,
                android: process.env.EXPO_PUBLIC_ANDROID_DOWNLOAD_URL,
              });

              if (storeUrl) {
                Linking.openURL(storeUrl);
              }
            },
          },
        ],
        { cancelable: false }, // Prevent dismissing the alert
      );
    }
  }, [isLoading, appVersions, currentVersion]);

  return null;
};

export default VersionCheck;
