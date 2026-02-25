import { MediaFilterProvider } from "@/context/MediaFilterContext";
import { TaskFilterProvider } from "@/context/TaskFilterContext";
import Stack from "expo-router/stack";

const Layout = () => {
  return (
    <TaskFilterProvider>
      <MediaFilterProvider>
        <Stack screenOptions={{ headerShown: false, gestureEnabled: true }}>
          <Stack.Screen name="index" />
          <Stack.Screen
            name="progress-report"
            options={{ headerShown: false }}
          />
          <Stack.Screen name="details" options={{ headerShown: false }} />
        </Stack>
      </MediaFilterProvider>
    </TaskFilterProvider>
  );
};

export default Layout;
