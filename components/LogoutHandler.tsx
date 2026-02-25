import { setLogoutCallback } from "@/api/axios";
import { authState } from "@/recoil/authAtom";
import { projectState } from "@/recoil/projectState";
import { taskState } from "@/recoil/taskState";
import { performLogout } from "@/utils/logout";
import { useConnection, useSendbirdChat } from "@sendbird/uikit-react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { useAuth0 } from "react-native-auth0";
import { useResetRecoilState } from "recoil";

/**
 * Component that sets up the global logout callback for the axios interceptor
 * This allows the axios interceptor to trigger logout when user 404 is detected
 */
export const LogoutHandler = () => {
  const { sdk } = useSendbirdChat();
  const { disconnect } = useConnection();
  const queryClient = useQueryClient();
  const auth0 = useAuth0();
  const resetAuth = useResetRecoilState(authState);
  const resetProject = useResetRecoilState(projectState);
  const resetTask = useResetRecoilState(taskState);
  const router = useRouter();

  useEffect(() => {
    // Set up the logout callback for the axios interceptor
    const logoutCallback = async () => {
      await performLogout({
        sendbirdSDK: sdk,
        queryClient,
        auth0: {
          clearCredentials: auth0.clearCredentials,
          clearSession: auth0.clearSession,
          user: auth0.user,
        },
        resetAuth,
        resetProject,
        resetTask,
        disconnect,
      });

      // Navigate to welcome screen after logout
      router.dismissTo("/(auth)/welcome");
    };

    setLogoutCallback(logoutCallback);

    // Cleanup: remove the callback when component unmounts
    return () => {
      setLogoutCallback(null);
    };
  }, [
    sdk,
    queryClient,
    auth0.clearCredentials,
    auth0.clearSession,
    auth0.user,
    resetAuth,
    resetProject,
    resetTask,
    disconnect,
    router,
  ]);

  // This component doesn't render anything
  return null;
};

export default LogoutHandler;
