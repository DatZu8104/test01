/* eslint-disable react-hooks/exhaustive-deps */
import { setToken } from "@/api/axios";
import LoadingIndicator from "@/components/LoadingIndicator";
import { Center } from "@/components/ui/center";
import { authState, initialValue } from "@/recoil/authAtom";
import { useRootNavigationState, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { useAuth0 } from "react-native-auth0";
import { useRecoilState } from "recoil";

export interface RouteGuardProps {
  children: React.ReactNode;
  fallbackRoute?: string;
  showLoading?: boolean;
  onAuthCheckComplete?: (isAuthenticated: boolean) => void;
}

export const RouteGuard: React.FC<RouteGuardProps> = ({
  children,
  fallbackRoute = "/(auth)/welcome",
  showLoading = true,
  onAuthCheckComplete,
}) => {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [auth, setAuth] = useRecoilState(authState);
  const { getCredentials } = useAuth0();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();

  /** Check if token is expired */
  const isTokenExpired = useCallback((): boolean => {
    if (!auth.expiresAt) return true;

    const bufferTime = 5 * 60 * 1000; // 5 minutes buffer
    const currentTime = Date.now();

    return currentTime >= auth.expiresAt * 1000 - bufferTime;
  }, [auth.expiresAt]);

  /** Refresh token and update auth state */
  const refreshTokens = useCallback(async (): Promise<string | null> => {
    try {
      const credentials = await getCredentials();

      if (credentials?.accessToken) {
        const newAuthState = {
          token: credentials.accessToken,
          refreshToken: credentials.refreshToken,
          user: credentials.user,
          expiresAt: credentials.expiresAt || 0,
          phoneNumber: auth.phoneNumber, // keep phone number
        };

        setAuth(newAuthState);
        setToken(credentials.accessToken);

        return credentials.accessToken;
      }

      throw new Error("No credentials received");
    } catch (error) {
      console.warn("RouteGuard: Failed to refresh tokens:", error);
      return null;
    }
  }, [getCredentials, setAuth]);

  /** Check authentication */
  const checkAuthentication = useCallback(async (): Promise<void> => {
    setIsLoading(true);

    try {
      // If token is not expired
      if (auth.token && !isTokenExpired()) {
        setToken(auth.token);
        setIsAuthenticated(true);
        onAuthCheckComplete?.(true);
        return;
      }

      // If token is expired -> try refresh
      const token = await refreshTokens();
      if (token) {
        setIsAuthenticated(true);
        onAuthCheckComplete?.(true);
        return;
      }

      // No valid token -> clear state
      setAuth(initialValue);
      setIsAuthenticated(false);
      onAuthCheckComplete?.(false);
      router.replace(fallbackRoute as any);
    } catch (error) {
      console.error("RouteGuard: Authentication check failed:", error);
      setAuth(initialValue);
      setIsAuthenticated(false);
      onAuthCheckComplete?.(false);
      router.replace(fallbackRoute as any);
    } finally {
      setIsLoading(false);
    }
  }, [
    auth.token,
    isTokenExpired,
    refreshTokens,
    setAuth,
    onAuthCheckComplete,
    router,
    fallbackRoute,
  ]);

  useEffect(() => {
    if (!rootNavigationState?.key) {
      return;
    }
    void checkAuthentication();
  }, [rootNavigationState?.key]);

  if (isLoading && showLoading) {
    return (
      <Center className="flex-1">
        <LoadingIndicator mode="light" />
      </Center>
    );
  }

  if (isAuthenticated && !isLoading) {
    return <>{children}</>;
  }

  return null;
};

export default RouteGuard;
