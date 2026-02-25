import { setRefreshTokenFunction, setToken } from "@/api/axios";
import LoadingIndicator from "@/components/LoadingIndicator";
import { Center } from "@/components/ui/center";
import { authState, initialValue } from "@/recoil/authAtom";
import * as Notifications from "expo-notifications";
import { Redirect } from "expo-router";
import React, { useEffect, useState } from "react";
import { useAuth0 } from "react-native-auth0";
import { useRecoilState } from "recoil";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export default function Index() {
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const { getCredentials } = useAuth0();
  const [auth, setAuth] = useRecoilState(authState);

  const refreshTokens = async (): Promise<string | null> => {
    try {
      const credentials = await getCredentials();

      if (credentials?.accessToken) {
        const newAuthState = {
          token: credentials.accessToken,
          refreshToken: credentials.refreshToken,
          user: credentials.user,
          expiresAt: credentials.expiresAt,
          phoneNumber: auth.phoneNumber,
        };

        setAuth(newAuthState);
        setToken(credentials.accessToken);

        return credentials.accessToken;
      }

      throw new Error("No credentials received");
    } catch (error) {
      return null;
    }
  };

  useEffect(() => {
    const checkUser = async () => {
      setLoading(true);
      const credentials = await getCredentials();
      if (credentials) {
        const token = await refreshTokens();
        if (token) {
          setAuthenticated(true);
        } else {
          setAuthenticated(false);
          setAuth({
            ...initialValue,
          });
        }
      } else {
        setAuthenticated(false);
        setAuth({
          ...initialValue,
        });
      }
      setLoading(false);
    };
    checkUser();
    setRefreshTokenFunction(refreshTokens);
  }, []);

  if (loading) {
    return (
      <Center className="flex-1">
        <LoadingIndicator mode="light" />
      </Center>
    );
  }

  return <Redirect href={!authenticated ? "/(auth)/welcome" : "/project"} />;
}
