import Logger from "@/api/Logger";
import { getKeyplanVersion } from "@/api/version_control";
import RouteGuard from "@/components/RouteGuard";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient } from "@tanstack/react-query";
import { Stack } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { StatusBar, View } from "react-native";
import ProjectInviteModal from "./[id]/project-invite-modal";

const Layout = () => {
  const queryClient = useQueryClient();
  const [isModalVisible, setIsModalVisible] = useState(false);

  const checkHash = useCallback(async () => {
    try {
      const storedHash = await AsyncStorage.getItem("keyplanVersion");
      const keyplanVersion = await getKeyplanVersion();

      if (storedHash !== keyplanVersion.hash) {
        queryClient.invalidateQueries({ queryKey: ["keyplanVersion"] });
        await AsyncStorage.setItem("keyplanVersion", keyplanVersion.hash);
      }
    } catch (error) {
      Logger.log(error);
    }
  }, [queryClient]);

  useEffect(() => {
    checkHash();
  }, [checkHash]);

  return (
    <RouteGuard>
      <StatusBar backgroundColor="transparent" />
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false, gestureEnabled: true }}>
          <Stack.Screen
            name="index"
            options={{ animation: "none", animationDuration: 0 }}
          />
          <Stack.Screen name="[id]/(tabs)" />
          <Stack.Screen name="[id]/photo-videos" />
          <Stack.Screen name="[id]/take-photo" />
          <Stack.Screen name="[id]/info" />
          <Stack.Screen name="[id]/feature-flags" />
        </Stack>

        {isModalVisible && (
          <ProjectInviteModal onClose={() => setIsModalVisible(false)} />
        )}
      </View>
    </RouteGuard>
  );
};

export default Layout;
