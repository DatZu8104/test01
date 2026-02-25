import RouteGuard from "@/components/RouteGuard";
import { ChevronLeftIcon, Icon } from "@/components/ui/icon";
import { Stack, useRouter } from "expo-router";
import { KeyboardAvoidingView, Platform, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function OnboardLayout() {
  const router = useRouter();

  return (
    <RouteGuard>
      <SafeAreaView className="flex-1 bg-primary-0">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1 bg-primary-0"
        >
          <TouchableOpacity className="p-4" onPress={() => router.back()}>
            <Icon as={ChevronLeftIcon} color="white" size="xl" />
          </TouchableOpacity>
          <Stack screenOptions={{ headerShown: false, gestureEnabled: true }}>
            <Stack.Screen name="project-invitation" />
            <Stack.Screen name="avatar" />
            <Stack.Screen name="fullName" />
            <Stack.Screen name="displayName" />
          </Stack>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </RouteGuard>
  );
}
