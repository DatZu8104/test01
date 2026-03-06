import { setToken } from "@/api/axios";
import Logger from "@/api/Logger";
import { deleteUserPushToken } from "@/api/user_push_token";
import { clearAllMMKVData } from "@/factory/queryPersister";
import DraftManager from "@/utils/draftManager";
import { type SendbirdChatSDK } from "@sendbird/uikit-utils";
import type { QueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { Auth0ContextInterface } from "react-native-auth0/lib/typescript/hooks/auth0-context";

/**
 * Parameters required for logout functionality
 */
export interface LogoutParams {
  /** Sendbird SDK instance */
  sendbirdSDK: SendbirdChatSDK;
  /** React Query client */
  queryClient: QueryClient;
  /** Auth0 context with clearCredentials and clearSession methods */
  auth0: Pick<
    Auth0ContextInterface<any>,
    "clearCredentials" | "clearSession" | "user"
  >;
  /** Function to reset auth state in Recoil */
  resetAuth: () => void;
  /** Function to reset project state in Recoil */
  resetProject: () => void;
  /** Function to reset task state in Recoil */
  resetTask: () => void;
  /** Function to disconnect from Sendbird */
  disconnect: () => Promise<void>;
}

/**
 * Centralized logout function that clears all cache and credentials
 * This should be called when:
 * - User explicitly logs out
 * - API returns 404 for /user endpoint (user not found)
 * - Authentication becomes invalid
 */
export const performLogout = async (params: LogoutParams): Promise<void> => {
  const {
    sendbirdSDK,
    queryClient,
    auth0,
    resetAuth,
    resetProject,
    resetTask,
    disconnect,
  } = params;

  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ??
    Constants?.easConfig?.projectId;

  if (projectId) {
    try {
      const token = await Notifications.getExpoPushTokenAsync({ projectId });
      const pushTokenString = token.data;
      await deleteUserPushToken(pushTokenString);
    } catch (error) {
      console.warn("Failed to delete push token:", error);
    }
  }

  // Disconnect from Sendbird
  try {
    await disconnect();
  } catch (error) {
    Logger.error("Failed to disconnect from Sendbird", error);
  }

  // Unregister push tokens from Sendbird
  if (Platform.OS === "ios") {
    sendbirdSDK.unregisterAPNSPushTokenAllForCurrentUser();
  } else if (Platform.OS === "android") {
    sendbirdSDK.unregisterFCMPushTokenAllForCurrentUser();
  }

  // Disconnect Sendbird SDK
  try {
    await sendbirdSDK.disconnect();
  } catch (error) {
    Logger.error("Failed to disconnect Sendbird SDK", error);
  }

  // Clear Sendbird cached data
  try {
    await sendbirdSDK.clearCachedData();
  } catch (error) {
    Logger.error("Failed to clear Sendbird cached data", error);
  }

  // Reset Recoil state
  resetAuth();
  resetProject();
  resetTask();

  // Clear draft messages
  DraftManager.clearAll();

  // Clear axios token
  setToken(null);

  // Clear React Query cache (in-memory)
  queryClient.cancelQueries();
  queryClient.clear();

  // Clear ALL MMKV data (React Query cache + user storage + UIKit config)
  // This prevents stale data from being loaded for a new user
  clearAllMMKVData();

  // Clear Auth0 session and credentials
  if (auth0.user?.email) {
    try {
      await auth0.clearSession();
    } catch (error) {
      Logger.error("Failed to clear Auth0 session", error);
    }
  }
  try {
    await auth0.clearCredentials();
  } catch (error) {
    Logger.error("Failed to clear Auth0 credentials", error);
  }
};
