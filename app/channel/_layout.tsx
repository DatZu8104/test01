import RouteGuard from "@/components/RouteGuard";
import { Stack } from "expo-router";

const Layout = () => (
  <RouteGuard>
    <Stack screenOptions={{ headerShown: false, gestureEnabled: true }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="create" />
      <Stack.Screen name="[id]/index" />
      <Stack.Screen name="[id]/invitation" />
      <Stack.Screen name="[id]/members" />
    </Stack>
  </RouteGuard>
);

export default Layout;
