import { GluestackUIProvider } from "@/components/ui/gluestack-ui-provider";
import { WebSocketProvider } from "@/components/WebSocketProvider";
import { ActionSheetProvider } from "@expo/react-native-action-sheet";
import {
  SendbirdUIKitContainer,
  TypingIndicatorType,
} from "@sendbird/uikit-react-native";
import { LightUIKitTheme } from "@sendbird/uikit-react-native-foundation";
import { useFonts } from "expo-font";
import * as NavigationBar from "expo-navigation-bar";
import * as Notifications from "expo-notifications";
import { Stack } from "expo-router";
import { ShareIntentProvider } from "expo-share-intent";
import * as SplashScreen from "expo-splash-screen";
import { useContext, useEffect, useLayoutEffect } from "react";
import { Platform, Text, TextInput } from "react-native";
import { Auth0Provider } from "react-native-auth0";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";
import { RecoilRoot, useRecoilState } from "recoil";
import { UIKitLocalConfigsContext } from "../context/uikitLocalConfigs";
import { GetTranslucent, platformServices, SetSendbirdSDK } from "../factory";
import { mmkv } from "../factory/mmkv";
import "../global.css";
import ErrorInfoScreen from "./error-send-bird";

import ErrorBoundary from "@/components/ErrorBoundary";
import ExportReadyModal from "@/components/ExportReadyModal";
import LogoutHandler from "@/components/LogoutHandler";
import ShareIntentRouteObserver from "@/components/share/ShareIntentRouteObserver";
import { ToastProvider } from "@/components/ToastProvider";
import { AUTH_CLIENT_ID, AUTH_DOMAIN } from "@/constants/token";
import { mmkvPersister } from "@/factory/queryPersister";
import { useAppLanguage } from "@/hooks/useAppLanguage";
import useDispatchExportNotification from "@/hooks/useDispatchExportNotification";
import { useSendbirdLocalization } from "@/hooks/useSendbirdLocalization";
import "@/i18n";
import { Logger } from "@/local_packages/uikit-utils/src/shared/logger";
import { chatState } from "@/recoil/chatState";
import { projectInvitationState } from "@/recoil/projectInvitationState";
import { taskState } from "@/recoil/taskState";
import "@/utils/notificationService";
import * as Sentry from "@sentry/react-native";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { setAudioModeAsync } from "expo-audio";
import { Image } from "expo-image";
import { useLastNotificationResponse } from "expo-notifications";
import { cssInterop } from "nativewind";
import {
  configureReanimatedLogger,
  ReanimatedLogLevel,
} from "react-native-reanimated";
if (__DEV__) {
  require("../reactotronconfig");
}

// Disable font scaling globally
// @ts-expect-error - defaultProps is deprecated but still works at runtime
Text.defaultProps = Text.defaultProps || {};
// @ts-expect-error - defaultProps is deprecated but still works at runtime
Text.defaultProps.allowFontScaling = false;
// @ts-expect-error - defaultProps is deprecated but still works at runtime
TextInput.defaultProps = TextInput.defaultProps || {};
// @ts-expect-error - defaultProps is deprecated but still works at runtime
TextInput.defaultProps.allowFontScaling = false;

Sentry.init({
  enabled: !__DEV__,
  dsn: "https://3f0e8b100ecb829035f27f558b02fca0@o4509638176145408.ingest.de.sentry.io/4509692871901264",

  // Adds more context data to events (IP address, cookies, user, etc.)
  // For more information, visit: https://docs.sentry.io/platforms/react-native/data-management/data-collected/
  sendDefaultPii: true,

  // Configure Session Replay
  ...(Platform.OS === "ios" && parseInt(String(Platform.Version), 10) >= 26
    ? {
        // TEMP iOS 26 mitigation: disable Sentry Session Replay (camera crash).
        // Ref: https://github.com/getsentry/sentry-react-native/issues/5146
        replaysSessionSampleRate: 0,
        replaysOnErrorSampleRate: 0,
        integrations: [Sentry.feedbackIntegration()],
      }
    : {
        replaysSessionSampleRate: 0.1,
        replaysOnErrorSampleRate: 1,
        integrations: [
          Sentry.mobileReplayIntegration(),
          Sentry.feedbackIntegration(),
        ],
      }),

  // uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: __DEV__,
});

// Nativewind configuration
cssInterop(Image, {
  className: "style",
});

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

if (Platform.OS === "android") {
  NavigationBar.setVisibilityAsync("visible");
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 1000 * 60 * 60 * 24, // 24 hours
      staleTime: 1000 * 60 * 5, // 5 minutes - show cached data immediately
    },
  },
});

const NotificationListener = () => {
  const [chat, setChat] = useRecoilState(chatState);
  const [task, setTask] = useRecoilState(taskState);
  const [projectInvitation, setProjectInvitation] = useRecoilState(
    projectInvitationState,
  );
  const dispatchExportNotification = useDispatchExportNotification();
  const lastNotificationResponse = useLastNotificationResponse();

  // Initialize language sync
  useAppLanguage();

  // Handle incoming notifications to set up grouping and deep linking
  useEffect(() => {
    // Set handler that intercepts notifications BEFORE they are displayed
    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        // === DEBUG: Log notification payload ===
        // console.log("=== NOTIFICATION RECEIVED ===");
        // console.log("📦 NOTIFICATION PAYLOAD:");
        // console.log("  title:", notification.request.content.title);
        // console.log("  body:", notification.request.content.body);

        const data = notification.request.content.data;
        let sendbirdData = data?.sendbird;

        // Parse sendbird data
        if (typeof sendbirdData === "string") {
          try {
            sendbirdData = JSON.parse(sendbirdData);
          } catch (e) {}
        }

        // === DEBUG: Log data payload ===
        // if (sendbirdData) {
        //   console.log("📦 DATA PAYLOAD (sendbird):");
        //   console.log("  push_title:", sendbirdData?.push_title);
        //   console.log("  channel.name:", sendbirdData?.channel?.name);
        //   console.log("  channel.channel_url:", sendbirdData?.channel?.channel_url);
        //   console.log("  sender.name:", sendbirdData?.sender?.name);
        //   console.log("  message:", sendbirdData?.message);
        // }

        // If this is a Sendbird notification with push_title but no title
        if (sendbirdData?.channel?.channel_url) {
          const pushTitle = sendbirdData?.push_title;
          const originalTitle = notification.request.content.title;

          // If title is missing but push_title exists, suppress original and create new
          if (pushTitle && !originalTitle) {
            // Schedule a new notification with the correct title
            Notifications.scheduleNotificationAsync({
              content: {
                title: pushTitle,
                body: notification.request.content.body,
                data: notification.request.content.data,
                sound: "default",
              },
              trigger: null,
            });

            // Suppress the original notification (no title)
            return {
              shouldShowAlert: false,
              shouldPlaySound: false,
              shouldSetBadge: true,
            };
          }

          // Sendbird notification with title already set - show with grouping
          return {
            shouldShowAlert: true,
            shouldPlaySound: true,
            shouldSetBadge: true,
            android: {
              groupKey: sendbirdData.channel.channel_url,
              channelId: "chat-messages",
            },
          };
        }

        // Non-Sendbird notification - show normally
        return {
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        };
      },
    });
  }, []);

  useEffect(() => {
    // Android only works with the useLastNotificationResponse hook if the app is in the foreground
    if (Platform.OS === "android") {
      try {
        let sendbirdMessage = null;
        lastNotificationResponse?.notification?.request?.content?.data
          ?.sendbird &&
          (sendbirdMessage = JSON.parse(
            lastNotificationResponse?.notification?.request?.content?.data
              ?.sendbird,
          ));

        if (sendbirdMessage) {
          const { channel } = sendbirdMessage;

          setChat({
            ...chat,
            idFromNotiffication: channel.channel_url,
          });
        } else {
          const data =
            lastNotificationResponse?.notification?.request?.content?.data ||
            {};
          if (data?.taskId) {
            setTask({
              ...task,
              idFromNotification: data.taskId,
            });
          } else if (dispatchExportNotification(data)) {
            return;
          } else if (data?.project_id) {
            const projectId = data?.project_id;
            setProjectInvitation({
              projectIdFromNotification: String(projectId),
            });
          }
        }
      } catch (error) {
        console.error(error);
      }
    }
  }, [lastNotificationResponse]);

  // Handle export notifications automatically when app is in foreground
  useEffect(() => {
    const foregroundListener = Notifications.addNotificationReceivedListener(
      (notification) => {
        try {
          const data = notification.request.content.data || {};
          dispatchExportNotification(data);
        } catch (error) {
          console.error("Error handling foreground notification:", error);
        }
      },
    );

    return () => {
      Notifications.removeNotificationSubscription(foregroundListener);
    };
  }, [dispatchExportNotification]);

  useLayoutEffect(() => {
    if (Platform.OS === "ios") {
      const listener = Notifications.addNotificationResponseReceivedListener(
        (response) => {
          try {
            let sendbirdMessage = null;
            const trigger = response.notification.request?.trigger;
            sendbirdMessage =
              trigger && "payload" in trigger
                ? trigger.payload?.sendbird
                : false;

            if (sendbirdMessage) {
              const { channel } = sendbirdMessage as {
                channel: { channel_url: string };
              };

              setChat({
                ...chat,
                idFromNotiffication: channel.channel_url,
              });
            } else {
              const data =
                response.notification.request.content.data ||
                lastNotificationResponse?.notification?.request?.content
                  ?.data ||
                {};
              if (data?.taskId) {
                setTask({
                  ...task,
                  idFromNotification: data.taskId,
                });
              } else if (dispatchExportNotification(data)) {
                return;
              } else if (data?.project_id) {
                const projectId = data?.project_id;
                setProjectInvitation({
                  projectIdFromNotification: String(projectId),
                });
              }
            }
          } catch (error) {
            console.error(error);
          }
        },
      );

      return () => {
        Notifications.removeNotificationSubscription(listener);
      };
    }
  }, []);

  return null;
};

export default Sentry.wrap(function RootLayout() {
  const { localConfigs } = useContext(UIKitLocalConfigsContext);
  const sendbirdStringSet = useSendbirdLocalization();

  const [loaded] = useFonts({
    // Font Geist
    Geist: require("../assets/fonts/Geist-Regular.ttf"),
    GeistBold: require("../assets/fonts/Geist-Bold.ttf"),
    GeistExtraBold: require("../assets/fonts/Geist-ExtraBold.ttf"),
    GeistLight: require("../assets/fonts/Geist-Light.ttf"),
    GeistExtraLight: require("../assets/fonts/Geist-ExtraLight.ttf"),
    GeistMedium: require("../assets/fonts/Geist-Medium.ttf"),
    GeistSemiBold: require("../assets/fonts/Geist-SemiBold.ttf"),
    GeistThin: require("../assets/fonts/Geist-Thin.ttf"),
    // Font Nunito
    Nunito: require("../assets/fonts/Nunito-Regular.ttf"),
    NunitoBold: require("../assets/fonts/Nunito-Bold.ttf"),
    NunitoLight: require("../assets/fonts/Nunito-Light.ttf"),
    NunitoMedium: require("../assets/fonts/Nunito-Medium.ttf"),
    NunitoSemiBold: require("../assets/fonts/Nunito-SemiBold.ttf"),
    NunitoExtraBold: require("../assets/fonts/Nunito-ExtraBold.ttf"),
    NunitoBlack: require("../assets/fonts/Nunito-Black.ttf"),
    NunitoExtraLight: require("../assets/fonts/Nunito-ExtraLight.ttf"),
    NunitoItalic: require("../assets/fonts/Nunito-Italic.ttf"),
    NunitoBoldItalic: require("../assets/fonts/Nunito-BoldItalic.ttf"),
    // Font Chivo Mono
    ChivoMono: require("../assets/fonts/ChivoMono-Regular.ttf"),
  });

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
      if (Platform.OS === "android") {
        Notifications.setNotificationChannelAsync("chat-messages", {
          name: "Chat Messages",
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#FF231F7C",
        });
      }
      configureReanimatedLogger({
        level: ReanimatedLogLevel.warn,
        strict: false,
      });
      if (Platform.OS === "ios") {
        setAudioModeAsync({
          playsInSilentMode: true,
        }).catch((error) => {
          Logger.error("Failed to set audio mode", error);
        });
      }
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister: mmkvPersister }}
    >
      <Auth0Provider domain={AUTH_DOMAIN} clientId={AUTH_CLIENT_ID}>
        <SendbirdUIKitContainer
          appId={process.env.EXPO_PUBLIC_SENDBIRD_APP_ID as string}
          localization={{
            stringSet: sendbirdStringSet,
          }}
          uikitOptions={{
            common: {
              enableUsingDefaultUserProfile: true,
            },
            groupChannel: {
              enableMention: true,
              typingIndicatorTypes: new Set([
                TypingIndicatorType.Text,
                TypingIndicatorType.Bubble,
              ]),
              replyType: localConfigs.replyType,
              threadReplySelectType: localConfigs.threadReplySelectType,
              enableVoiceMessage: true,
              input: {
                // @ts-ignore - Custom property not in Sendbird types
                sitewalk: true,
              } as any,
            } as any,
            groupChannelList: {
              enableTypingIndicator: true,
              enableMessageReceiptStatus: true,
            },
            groupChannelSettings: {
              enableMessageSearch: true,
            },
          }}
          chatOptions={{
            localCacheStorage: mmkv,
            onInitialized: SetSendbirdSDK,
            enableAutoPushTokenRegistration: true,
            localCacheEnabled: false,
          }}
          platformServices={platformServices}
          styles={{
            defaultHeaderTitleAlign: "left", //'center',
            theme: LightUIKitTheme,
            // theme: colorScheme === "light" ? LightUIKitTheme : DarkUIKitTheme,
            statusBarTranslucent: GetTranslucent(),
          }}
          errorBoundary={{ ErrorInfoComponent: ErrorInfoScreen }}
          userProfile={{
            onCreateChannel: () => {},
          }}
        >
          <GluestackUIProvider mode={"light"}>
            <ErrorBoundary>
              <ShareIntentProvider>
                <RecoilRoot>
                  <ShareIntentRouteObserver />
                  <ToastProvider>
                    <NotificationListener />
                    <LogoutHandler />
                    <WebSocketProvider />
                    <GestureHandlerRootView style={{ flex: 1 }}>
                      <ActionSheetProvider>
                        <Stack
                          screenOptions={{
                            headerShown: false,
                            gestureEnabled: true,
                          }}
                        >
                          <Stack.Screen name="(auth)" />
                          <Stack.Screen name="onboard" />
                          <Stack.Screen name="invite/[token]" />
                          <Stack.Screen name="channel" />
                          <Stack.Screen name="project" />
                          <Stack.Screen name="create-edit-todo" />
                          <Stack.Screen name="create-edit-todo-success" />
                          <Stack.Screen name="search" />
                          <Stack.Screen
                            name="share-intake"
                            options={{
                              headerShown: false,
                              animation: "none",
                            }}
                          />
                          <Stack.Screen
                            name="share-annotate"
                            options={{
                              headerShown: false,
                              animation: "none",
                            }}
                          />
                        </Stack>
                      </ActionSheetProvider>
                    </GestureHandlerRootView>
                    <ExportReadyModal />
                  </ToastProvider>
                </RecoilRoot>
              </ShareIntentProvider>
            </ErrorBoundary>
          </GluestackUIProvider>
        </SendbirdUIKitContainer>
      </Auth0Provider>
    </PersistQueryClientProvider>
  );
});
