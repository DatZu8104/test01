import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import {
  FEATURE_FLAG_REGISTRY,
  getFeatureFlags,
  setFeatureFlag,
} from "@/utils/featureFlagStorage";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StatusBar, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const FeatureFlagsScreen = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [flags, setFlags] = useState(getFeatureFlags);

  const handleToggle = useCallback((key: string, value: boolean) => {
    setFeatureFlag(key, value);
    setFlags((prev) => ({ ...prev, [key]: value }));
  }, []);

  return (
    <>
      <StatusBar barStyle="dark-content" />
      <Box className="flex-1 bg-background-50">
        {/* Header */}
        <HStack
          className="items-center justify-between px-4 border-b border-typography-300 bg-white"
          style={{ paddingTop: insets.top + 12, paddingBottom: 12 }}
        >
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons
              name="chevron-back-outline"
              size={24}
              color={tailwindColors.typography[900]}
            />
          </TouchableOpacity>
          <Heading size="lg" className="color-typography-900">
            Feature Flags
          </Heading>
          <Box style={{ width: 24 }} />
        </HStack>

        {/* Content */}
        <ScrollView
          className="flex-1 bg-[#F5F5F5]"
          contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
          showsVerticalScrollIndicator={false}
        >
          <VStack className="px-4 pt-6">
            <Text className="color-typography-600 mb-4">
              Toggle feature flags for testing purposes. Changes take effect
              after clicking Save button on Setting screen.
            </Text>

            {FEATURE_FLAG_REGISTRY.length === 0 ? (
              <Box className="bg-white rounded-lg p-4">
                <Text className="color-typography-500 text-center">
                  No feature flags configured. Add flags in
                  utils/featureFlagStorage.ts
                </Text>
              </Box>
            ) : (
              <VStack className="bg-white rounded-lg overflow-hidden">
                {FEATURE_FLAG_REGISTRY.map((flagMeta, index) => (
                  <VStack
                    key={flagMeta.key}
                    className={`px-4 py-3 ${
                      index > 0 ? "border-t border-typography-200" : ""
                    }`}
                  >
                    <HStack className="items-center justify-between">
                      <VStack className="flex-1 mr-4">
                        <Text className="color-typography-900 font-geistMedium">
                          {flagMeta.label}
                        </Text>
                        <Text className="color-typography-500 text-xs mt-1">
                          {flagMeta.description}
                        </Text>
                      </VStack>
                      <Switch
                        value={flags[flagMeta.key] ?? flagMeta.defaultValue}
                        onValueChange={(value) =>
                          handleToggle(flagMeta.key, value)
                        }
                        trackColor={{ false: "#E5E5E5", true: "#0DA6F2" }}
                        thumbColor="#FBFBFB"
                        ios_backgroundColor="#E5E5E5"
                      />
                    </HStack>
                  </VStack>
                ))}
              </VStack>
            )}
          </VStack>
        </ScrollView>
      </Box>
    </>
  );
};

export default FeatureFlagsScreen;
