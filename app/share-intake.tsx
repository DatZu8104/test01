import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  SafeAreaView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import {
  AntDesign,
  Feather,
  Ionicons,
  MaterialIcons,
} from "@expo/vector-icons";
import { Image } from "expo-image";
import { Redirect, useNavigation, useRouter } from "expo-router";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system";
import { useShareIntentContext } from "expo-share-intent";
import { Pencil, Search as SearchIcon } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useAuth0 } from "react-native-auth0";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilState, useRecoilValue } from "recoil";
import { useSendbirdChat } from "@sendbird/uikit-react-native";

import { addUserToChannel } from "@/api/channel_users";
import Logger from "@/api/Logger";
import { speechToText } from "@/api/Transcriptions";
import { setToken } from "@/api/axios";
import CustomIcon from "@/components/CustomIcon/CustomIcon";
import Input from "@/components/Input";
import LoadingIndicator from "@/components/LoadingIndicator";
import ShareChannelList from "@/components/share/ShareChannelList";
import ShareProjectList from "@/components/share/ShareProjectList";
import { ShareSendOverlay } from "@/components/share/ShareSendOverlay";
import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { Text } from "@/components/ui/text";
import { CHANNEL_TYPE } from "@/constants";
import { tailwindColors } from "@/constants/Colors";
import { useShareContentSend } from "@/hooks/useShareContentSend";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import useGetProjects from "@/hooks/react-query/useGetProjects";
import { authState, initialValue } from "@/recoil/authAtom";
import { languageState } from "@/recoil/languageAtom";
import { tempAtom } from "@/recoil/tempState";
import type { Project } from "@/api/projects";
import type { ShareDestination } from "@/components/share/ShareChannelList";
import type { ShareContentPayload } from "@/hooks/useShareContentSend";
import type { GroupChannel } from "@sendbird/chat/groupChannel";
import type { ShareIntentFile } from "expo-share-intent";

type ShareStep = "project" | "channel";
type ChannelMode = "select" | "compose";

type VoiceUIState = "idle" | "recording" | "recorded" | "playing";

interface VoiceState {
  uiState: VoiceUIState;
  durationSeconds: number;
  uri: string | null;
  isTranscribing: boolean;
}

interface ShareAnnotationResult {
  requestId: string;
  status: "saved" | "cancelled";
  imageUri?: string;
  fileName?: string;
  mimeType?: string;
}

interface ShareSearchInputProps {
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  editable?: boolean;
}

const EMPTY_VOICE_STATE: VoiceState = {
  uiState: "idle",
  durationSeconds: 0,
  uri: null,
  isTranscribing: false,
};

const isSupportedMediaFile = (file: ShareIntentFile): boolean =>
  Boolean(file.path) &&
  (file.mimeType?.startsWith("image/") || file.mimeType?.startsWith("video/"));

const ShareSearchInput = ({
  placeholder,
  value,
  onChangeText,
  editable = true,
}: ShareSearchInputProps) => (
  <View style={styles.searchInputContainer}>
    <SearchIcon size={16} color={tailwindColors.primary[300]} />
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={tailwindColors.primary[300]}
      style={styles.searchInput}
      editable={editable}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="search"
      clearButtonMode="while-editing"
    />
  </View>
);

const getDisplayFileName = (file: ShareIntentFile): string => {
  if (file.fileName?.trim()) {
    return file.fileName.trim();
  }

  if (file.mimeType?.startsWith("image/")) {
    return "shared-image";
  }

  if (file.mimeType?.startsWith("video/")) {
    return "shared-video";
  }

  return "shared-file";
};

const getShareKindLabelKey = (file: ShareIntentFile): string => {
  if (file.mimeType?.startsWith("image/")) {
    return "image";
  }

  if (file.mimeType?.startsWith("video/")) {
    return "video";
  }

  return "file";
};

export default function ShareIntakeScreen() {
  const { t } = useTranslation("project");
  const { t: tCommon } = useTranslation("common");
  const { hasShareIntent, shareIntent, resetShareIntent, isReady } =
    useShareIntentContext();
  const { getCredentials } = useAuth0();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { sdk } = useSendbirdChat();
  const [auth, setAuth] = useRecoilState(authState);
  const [temp, setTemp] = useRecoilState(tempAtom);
  const { inAppLanguage } = useRecoilValue(languageState);

  const { data: projectsData } = useGetProjects();
  const { data: currentUser } = useGetCurrentUser();

  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );
  const [selectedDestination, setSelectedDestination] =
    useState<ShareDestination | null>(null);
  const [projectSearchQuery, setProjectSearchQuery] = useState<string>("");
  const [channelSearchQuery, setChannelSearchQuery] = useState<string>("");
  const [comment, setComment] = useState<string>("");
  const [isResolvingDestination, setIsResolvingDestination] =
    useState<boolean>(false);
  const [annotatedImageFile, setAnnotatedImageFile] =
    useState<ShareIntentFile | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceState>(EMPTY_VOICE_STATE);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState<boolean>(false);
  const [channelMode, setChannelMode] = useState<ChannelMode>("select");

  const {
    state: sendState,
    errorMessage,
    sendSharedFile,
    retry,
    canRetry,
  } = useShareContentSend();

  const sharedFiles = useMemo<ShareIntentFile[]>(
    () => (shareIntent.files || []).filter((file) => Boolean(file.path)),
    [shareIntent.files],
  );
  const sharedMediaFiles = useMemo<ShareIntentFile[]>(
    () => sharedFiles.filter(isSupportedMediaFile),
    [sharedFiles],
  );
  const sharedFile = useMemo<ShareIntentFile | undefined>(
    () => sharedMediaFiles[0],
    [sharedMediaFiles],
  );

  const allowRemoveRef = useRef<boolean>(false);
  const pendingAnnotationRequestIdRef = useRef<string | null>(null);
  const lastSentChannelUrlRef = useRef<string | null>(null);
  const voiceRecordingRef = useRef<Audio.Recording | null>(null);
  const voiceSoundRef = useRef<Audio.Sound | null>(null);
  const voiceActiveURIRef = useRef<string | null>(null);

  const selectedProject = useMemo<Project | undefined>(
    () =>
      selectedProjectId
        ? projectsData?.projects?.find(
            (project) => project.id === selectedProjectId,
          )
        : undefined,
    [projectsData?.projects, selectedProjectId],
  );

  const currentStep: ShareStep = selectedProjectId ? "channel" : "project";
  const effectiveSharedFile = annotatedImageFile || sharedFile;
  const isImageShare = Boolean(
    effectiveSharedFile?.mimeType?.startsWith("image/"),
  );
  const isComposeMode =
    currentStep === "channel" && channelMode === "compose" && isImageShare;
  const isBusy = sendState === "sending" || isResolvingDestination;
  const isTranscribing = voiceState.isTranscribing;
  const hasMessage = comment.length > 0;
  const canSend =
    Boolean(selectedDestination && effectiveSharedFile) &&
    !isBusy &&
    !isTranscribing;

  const patchVoiceState = useCallback((update: Partial<VoiceState>) => {
    setVoiceState((prev) => ({ ...prev, ...update }));
  }, []);

  const formatVoiceDuration = useCallback((seconds: number): string => {
    const minutes = Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0");
    const remainingSeconds = (seconds % 60).toString().padStart(2, "0");
    return `${minutes}:${remainingSeconds}`;
  }, []);

  const checkAuth = useCallback(async () => {
    setAuthChecking(true);

    try {
      const bufferTimeMs = 5 * 60 * 1000;
      const tokenValid =
        Boolean(auth.token) &&
        auth.expiresAt * 1000 - bufferTimeMs > Date.now();

      if (tokenValid && auth.token) {
        setToken(auth.token);
        setIsAuthenticated(true);
        return;
      }

      const credentials = await getCredentials();

      if (credentials?.accessToken) {
        setAuth({
          token: credentials.accessToken,
          refreshToken: credentials.refreshToken,
          user: credentials.user,
          expiresAt: credentials.expiresAt || 0,
          phoneNumber: auth.phoneNumber,
        });
        setToken(credentials.accessToken);
        setIsAuthenticated(true);
      } else {
        setAuth(initialValue);
        setIsAuthenticated(false);
      }
    } catch {
      setAuth(initialValue);
      setIsAuthenticated(false);
    } finally {
      setAuthChecking(false);
    }
  }, [auth.expiresAt, auth.phoneNumber, auth.token, getCredentials, setAuth]);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.select({ ios: "keyboardWillShow", default: "keyboardDidShow" }),
      () => setIsKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(
      Platform.select({ ios: "keyboardWillHide", default: "keyboardDidHide" }),
      () => setIsKeyboardVisible(false),
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    setAnnotatedImageFile(null);
    setComment("");
    setVoiceState(EMPTY_VOICE_STATE);
    pendingAnnotationRequestIdRef.current = null;
  }, [sharedFile?.path]);

  useEffect(() => {
    const annotationResult = temp.shareAnnotationResult as
      | ShareAnnotationResult
      | undefined;
    const pendingRequestId = pendingAnnotationRequestIdRef.current;

    if (!annotationResult || !pendingRequestId) {
      return;
    }

    if (annotationResult.requestId !== pendingRequestId) {
      return;
    }

    pendingAnnotationRequestIdRef.current = null;
    setTemp((prev) => ({
      ...prev,
      shareAnnotationResult: undefined,
      shareAnnotationRequest: undefined,
    }));

    const baseFile = annotatedImageFile || sharedFile;

    if (
      annotationResult.status === "saved" &&
      annotationResult.imageUri &&
      baseFile
    ) {
      setAnnotatedImageFile({
        ...baseFile,
        path: annotationResult.imageUri,
        fileName: annotationResult.fileName || baseFile.fileName || undefined,
        mimeType: annotationResult.mimeType || "image/png",
      });
    }
  }, [annotatedImageFile, setTemp, sharedFile, temp.shareAnnotationResult]);

  useEffect(() => {
    return () => {
      voiceRecordingRef.current?.stopAndUnloadAsync().catch(() => undefined);
      voiceSoundRef.current?.unloadAsync().catch(() => undefined);
    };
  }, []);

  const handleDismiss = useCallback(
    (result: "success" | "cancelled" | "error") => {
      resetShareIntent(true);
      allowRemoveRef.current = true;

      if (result === "success" && lastSentChannelUrlRef.current) {
        router.replace({
          pathname: "/channel/[id]",
          params: { id: lastSentChannelUrlRef.current },
        });
        return;
      }

      if (Platform.OS === "android") {
        BackHandler.exitApp();
        return;
      }

      try {
        router.back();
      } catch {
        router.replace("/project");
      }
    },
    [resetShareIntent, router],
  );

  useEffect(() => {
    if (sendState === "success") {
      const timeout = setTimeout(() => {
        handleDismiss("success");
      }, 500);

      return () => clearTimeout(timeout);
    }

    return undefined;
  }, [handleDismiss, sendState]);

  const handleProjectSelect = useCallback((project: Project) => {
    setSelectedProjectId(project.id);
    setSelectedDestination(null);
    setChannelSearchQuery("");
    setChannelMode("select");
  }, []);

  const handleBackFromChannels = useCallback(() => {
    setSelectedProjectId(null);
    setSelectedDestination(null);
    setChannelSearchQuery("");
    setChannelMode("select");
  }, []);

  const handleChannelBack = useCallback(() => {
    if (channelMode === "compose") {
      Keyboard.dismiss();
      pendingAnnotationRequestIdRef.current = null;
      setTemp((prev) => ({
        ...prev,
        shareAnnotationRequest: undefined,
        shareAnnotationResult: undefined,
      }));
      setChannelMode("select");
      return;
    }

    handleBackFromChannels();
  }, [channelMode, handleBackFromChannels, setTemp]);

  const channelStepSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) => {
          if (currentStep !== "channel") {
            return false;
          }

          const startedNearLeftEdge = gestureState.x0 <= 32;
          const isHorizontalSwipe =
            Math.abs(gestureState.dx) > 12 &&
            Math.abs(gestureState.dx) > Math.abs(gestureState.dy);

          return startedNearLeftEdge && isHorizontalSwipe;
        },
        onPanResponderRelease: (_, gestureState) => {
          const isBackSwipe =
            gestureState.dx > 48 && Math.abs(gestureState.dy) < 40;

          if (currentStep === "channel" && isBackSwipe) {
            handleChannelBack();
          }
        },
      }),
    [currentStep, handleChannelBack],
  );

  useEffect(() => {
    const unsubscribe = navigation.addListener("beforeRemove", (event) => {
      if (allowRemoveRef.current || currentStep !== "channel") {
        return;
      }

      event.preventDefault();
      handleChannelBack();
    });

    return unsubscribe;
  }, [currentStep, handleChannelBack, navigation]);

  useEffect(() => {
    navigation.setOptions({
      gestureEnabled: false,
    });
  }, [navigation]);

  useEffect(() => {
    if (currentStep !== "channel") {
      setChannelMode("select");
    }
  }, [currentStep]);

  const handleDestinationSelect = useCallback(
    (destination: ShareDestination) => {
      setSelectedDestination(destination);
    },
    [],
  );

  const resolveDestinationChannel = useCallback(
    async (destination: ShareDestination): Promise<GroupChannel> => {
      if (destination.type === "channel") {
        return destination.channel;
      }

      if (destination.existingDirectChannel) {
        return destination.existingDirectChannel;
      }

      const sendbirdUserId =
        destination.member.sendbirdUser?.user_id ||
        destination.member.user_uuid;
      const currentSendbirdUserId = sdk.currentUser?.userId;

      if (!currentSendbirdUserId || !sendbirdUserId) {
        throw new Error(
          t("shareIntake.userNotAvailable", {
            defaultValue: "User is not available for messaging",
          }),
        );
      }

      const channel = await sdk.groupChannel.createChannel({
        invitedUserIds: [sendbirdUserId],
        name: "",
        coverUrl: destination.member.profile_url || undefined,
        data: JSON.stringify({ channelType: CHANNEL_TYPE.DIRECT }),
      });

      const currentUserUuid = currentUser?.user_uuid;
      const jiraProjectId = selectedProject?.jiraProjectId || "";
      const userUuids = [destination.member.user_uuid, currentUserUuid].filter(
        (value): value is string => Boolean(value),
      );

      await Promise.all(
        userUuids.map((userUuid) =>
          addUserToChannel(channel.url, {
            user_uuid: userUuid,
            jira_project_id: jiraProjectId,
          }).catch((error) => {
            Logger.error(
              "share-intake: Failed to link user to direct channel",
              {
                channelUrl: channel.url,
                userUuid,
                error,
              },
            );
          }),
        ),
      );

      setSelectedDestination({
        ...destination,
        existingDirectChannel: channel,
      });

      return channel as GroupChannel;
    },
    [currentUser?.user_uuid, sdk, selectedProject?.jiraProjectId, t],
  );

  const handleVoiceCaptionPress = useCallback(async () => {
    if (voiceState.uiState !== "idle") {
      return;
    }

    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          t("takePhoto.micPermissionTitle"),
          t("takePhoto.micPermissionMessage"),
        );
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync({
        android: {
          extension: ".m4a",
          outputFormat: Audio.AndroidOutputFormat.MPEG_4,
          audioEncoder: Audio.AndroidAudioEncoder.AAC,
          sampleRate: 16000,
          numberOfChannels: 1,
          bitRate: 128000,
        },
        ios: {
          extension: ".m4a",
          outputFormat: Audio.IOSOutputFormat.LINEARPCM,
          audioQuality: Audio.IOSAudioQuality.HIGH,
          sampleRate: 16000,
          numberOfChannels: 1,
          bitRate: 128000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
        web: {},
      });

      recording.setProgressUpdateInterval(500);
      recording.setOnRecordingStatusUpdate((status) => {
        if (status.isRecording) {
          patchVoiceState({
            durationSeconds: Math.floor((status.durationMillis ?? 0) / 1000),
          });
        }
      });

      voiceRecordingRef.current = recording;
      patchVoiceState({
        uiState: "recording",
        durationSeconds: 0,
        uri: null,
        isTranscribing: false,
      });
    } catch (error) {
      Logger.error("[ShareIntake] Failed to start voice recording", error);
    }
  }, [patchVoiceState, t, voiceState.uiState]);

  const handleVoiceStopPress = useCallback(async () => {
    if (voiceState.uiState !== "recording") {
      return;
    }

    try {
      await voiceRecordingRef.current?.stopAndUnloadAsync();
      const uri = voiceRecordingRef.current?.getURI() ?? null;
      voiceRecordingRef.current = null;
      voiceActiveURIRef.current = uri;

      patchVoiceState({
        uiState: "recorded",
        uri,
        isTranscribing: Boolean(uri),
      });

      if (uri) {
        try {
          const fileInfo = await FileSystem.getInfoAsync(uri);
          const fileSize =
            "size" in fileInfo && typeof fileInfo.size === "number"
              ? fileInfo.size
              : 0;

          const audioFile = {
            uri,
            name: "voice-caption.m4a",
            type: "audio/mp4",
            size: fileSize,
          } as unknown as File;

          const transcript = await speechToText(
            audioFile,
            "whisper-1",
            inAppLanguage,
          );

          if (transcript?.trim() && voiceActiveURIRef.current === uri) {
            setComment(transcript.trim());
          }
        } finally {
          patchVoiceState({ isTranscribing: false });
        }
      }
    } catch (error) {
      Logger.error("[ShareIntake] Failed to stop voice recording", error);
      patchVoiceState({
        uiState: "idle",
        durationSeconds: 0,
        uri: null,
        isTranscribing: false,
      });
    } finally {
      Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(
        () => undefined,
      );
    }
  }, [inAppLanguage, patchVoiceState, voiceState.uiState]);

  const handleVoicePlayPause = useCallback(async () => {
    if (voiceState.uiState === "recorded") {
      if (!voiceState.uri) {
        return;
      }

      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
        });

        const { sound } = await Audio.Sound.createAsync(
          { uri: voiceState.uri },
          { shouldPlay: true },
          (status) => {
            if (status.isLoaded && status.didJustFinish) {
              patchVoiceState({ uiState: "recorded" });
              sound.unloadAsync().catch(() => undefined);
              voiceSoundRef.current = null;
            }
          },
        );

        voiceSoundRef.current = sound;
        patchVoiceState({ uiState: "playing" });
      } catch (error) {
        Logger.error("[ShareIntake] Failed to play voice recording", error);
      }

      return;
    }

    if (voiceState.uiState === "playing") {
      try {
        await voiceSoundRef.current?.pauseAsync();
        patchVoiceState({ uiState: "recorded" });
      } catch (error) {
        Logger.error("[ShareIntake] Failed to pause voice recording", error);
      }
    }
  }, [patchVoiceState, voiceState.uiState, voiceState.uri]);

  const handleVoiceDiscard = useCallback(async () => {
    voiceActiveURIRef.current = null;

    try {
      await voiceSoundRef.current?.stopAsync();
      await voiceSoundRef.current?.unloadAsync();
    } catch {
      // ignore cleanup errors
    }

    voiceSoundRef.current = null;
    setVoiceState(EMPTY_VOICE_STATE);
    setComment("");
  }, []);

  const handleOpenAnnotation = useCallback(() => {
    if (!effectiveSharedFile?.path || !isImageShare || isBusy) {
      return;
    }

    const requestId = `${Date.now()}_${Math.random().toString(16).slice(2)}`;
    pendingAnnotationRequestIdRef.current = requestId;

    setTemp((prev) => ({
      ...prev,
      shareAnnotationRequest: {
        requestId,
        imageUri: effectiveSharedFile.path,
      },
      shareAnnotationResult: undefined,
    }));

    router.push({
      pathname: "/share-annotate",
      params: {
        requestId,
        imageUri: effectiveSharedFile.path,
      },
    });
  }, [effectiveSharedFile, isBusy, isImageShare, router, setTemp]);

  const handleResetAnnotatedImage = useCallback(() => {
    pendingAnnotationRequestIdRef.current = null;
    setTemp((prev) => ({
      ...prev,
      shareAnnotationRequest: undefined,
      shareAnnotationResult: undefined,
    }));
    setAnnotatedImageFile(null);
  }, [setTemp]);

  const handleSend = useCallback(async () => {
    if (!effectiveSharedFile || !selectedDestination || !canSend) {
      return;
    }

    const payload: ShareContentPayload = {
      file: effectiveSharedFile,
      comment,
    };

    try {
      setIsResolvingDestination(true);
      const channel = await resolveDestinationChannel(selectedDestination);
      await sendSharedFile(channel, payload);
      lastSentChannelUrlRef.current = channel.url;
    } catch (error) {
      Logger.error(
        "share-intake: Failed to prepare destination channel",
        error,
      );
      Alert.alert(
        t("shareIntake.sendFailedTitle", { defaultValue: "Unable to Send" }),
        t("shareIntake.prepareDestinationFailed", {
          defaultValue:
            "We couldn't prepare the selected chat. Please try another destination.",
        }),
      );
    } finally {
      setIsResolvingDestination(false);
    }
  }, [
    canSend,
    comment,
    effectiveSharedFile,
    resolveDestinationChannel,
    selectedDestination,
    sendSharedFile,
    t,
  ]);

  const handleNextFromDestination = useCallback(() => {
    if (!selectedDestination || isBusy) {
      return;
    }

    if (isImageShare) {
      setChannelMode("compose");
      return;
    }

    void handleSend();
  }, [handleSend, isBusy, isImageShare, selectedDestination]);

  const handleCancel = useCallback(() => {
    handleDismiss("cancelled");
  }, [handleDismiss]);

  const handleErrorCancel = useCallback(() => {
    handleDismiss("error");
  }, [handleDismiss]);

  if (isReady && !hasShareIntent) {
    return <Redirect href="/project" />;
  }

  if (!isReady || authChecking) {
    return (
      <Center className="flex-1 bg-background-0">
        <LoadingIndicator mode="light" />
      </Center>
    );
  }

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.container}>
        <Center className="flex-1 px-6 gap-4">
          <Text size="xl" className="font-bold text-primary-500">
            {t("shareIntake.notSignedInTitle", {
              defaultValue: "Not Signed In",
            })}
          </Text>
          <Text className="text-primary-200 text-center">
            {t("shareIntake.notSignedInDescription", {
              defaultValue:
                "Please open OnSite and sign in before sharing photos or videos.",
            })}
          </Text>
          <TouchableOpacity onPress={handleCancel} style={styles.dismissButton}>
            <Text className="text-white font-semibold">
              {tCommon("actions.close", { defaultValue: "Close" })}
            </Text>
          </TouchableOpacity>
        </Center>
      </SafeAreaView>
    );
  }

  if (!effectiveSharedFile) {
    return (
      <SafeAreaView style={styles.container}>
        <Center className="flex-1 px-6 gap-4">
          <Text size="xl" className="font-bold text-primary-500">
            {t("shareIntake.unsupportedTitle", {
              defaultValue: "Unsupported Share Content",
            })}
          </Text>
          <Text className="text-primary-200 text-center">
            {t("shareIntake.unsupportedDescription", {
              defaultValue: "Please share one photo or video to OnSite.",
            })}
          </Text>
          <TouchableOpacity onPress={handleCancel} style={styles.dismissButton}>
            <Text className="text-white font-semibold">
              {tCommon("actions.close", { defaultValue: "Close" })}
            </Text>
          </TouchableOpacity>
        </Center>
      </SafeAreaView>
    );
  }

  const fileName = getDisplayFileName(effectiveSharedFile);
  const fileKindLabel = t(
    `shareIntake.kinds.${getShareKindLabelKey(effectiveSharedFile)}`,
    {
      defaultValue: getShareKindLabelKey(effectiveSharedFile),
    },
  );

  return (
    <SafeAreaView
      style={isComposeMode ? styles.composeScreenContainer : styles.container}
    >
      <KeyboardAvoidingView
        style={isComposeMode ? styles.composeScreenContainer : styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 6 : 0}
      >
        <Box
          className="px-4 py-3"
          style={isComposeMode ? styles.composeHeader : undefined}
        >
          <Box className="flex-row items-center justify-between">
            <TouchableOpacity
              onPress={
                currentStep === "project" ? handleCancel : handleChannelBack
              }
              style={styles.iconButton}
              hitSlop={8}
            >
              <Ionicons
                name="chevron-back-outline"
                size={22}
                color={
                  isComposeMode
                    ? tailwindColors.typography[300]
                    : tailwindColors.typography[700]
                }
              />
            </TouchableOpacity>

            <Text
              size={isComposeMode ? "lg" : "md"}
              className={
                isComposeMode
                  ? "font-bold text-typography-300"
                  : "font-medium color-typography-900"
              }
              style={isComposeMode ? styles.composeHeaderTitle : undefined}
            >
              {isComposeMode
                ? t("shareIntake.addCommentTitle", {
                    defaultValue: "Add a comment",
                  })
                : t("shareIntake.sendTo", {
                    defaultValue: "Send to",
                  })}
            </Text>

            <Box style={styles.headerSpacer} />
          </Box>
        </Box>

        {currentStep === "project" ? (
          <Box className="flex-1">
            <Box className="px-4 py-3">
              <ShareSearchInput
                placeholder={t("shareIntake.searchProjects", {
                  defaultValue: "Search projects",
                })}
                value={projectSearchQuery}
                onChangeText={setProjectSearchQuery}
                editable={!isBusy}
              />
            </Box>
            <ShareProjectList
              disabled={isBusy}
              searchQuery={projectSearchQuery}
              onProjectSelect={handleProjectSelect}
            />
          </Box>
        ) : isComposeMode ? (
          <Box className="flex-1" style={styles.composeContainer}>
            <View style={styles.previewContainer}>
              <Image
                source={{ uri: effectiveSharedFile.path }}
                style={styles.previewImage}
                contentFit="contain"
              />
              {!isKeyboardVisible && (
                <View style={styles.previewActionButtons}>
                  {annotatedImageFile && (
                    <TouchableOpacity
                      onPress={handleResetAnnotatedImage}
                      style={styles.annotateButton}
                      disabled={isBusy}
                    >
                      <Ionicons name="refresh" size={18} color="white" />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={handleOpenAnnotation}
                    style={styles.annotateButton}
                    disabled={isBusy}
                  >
                    <Pencil size={18} color="white" />
                  </TouchableOpacity>
                </View>
              )}
            </View>

            <View style={styles.bottomComposer}>
              {sharedFiles.length > 1 && (
                <Text size="xs" className="text-typography-400 mb-2">
                  {t("shareIntake.firstFileOnly", {
                    defaultValue:
                      "Only the first shared photo or video will be sent in this version.",
                  })}
                </Text>
              )}

              <View className="flex-row items-center gap-2">
                {voiceState.uiState === "idle" ? (
                  <Input
                    placeholder={t("takePhoto.enterMessage")}
                    fieldClassName="text-white placeholder:text-white"
                    className="bg-[#181719] rounded-full border border-[#414141] flex-1"
                    multilineAutoHeight
                    minHeight={40}
                    maxHeight={60}
                    value={comment}
                    fieldProps={{
                      multiline: true,
                      numberOfLines: 3,
                      keyboardAppearance: "dark",
                      onChangeText: (text: string) => {
                        setComment(text);
                      },
                      ...(Platform.OS === "ios" && {
                        style: styles.iosInputPadding,
                      }),
                    }}
                  />
                ) : voiceState.uiState === "recording" ? (
                  <View
                    className="flex-1 flex-row items-center justify-center gap-2 bg-[#181719] rounded-full border border-[#414141]"
                    style={{ minHeight: 40 }}
                  >
                    <View className="w-2 h-2 rounded-full bg-red-500" />
                    <Text
                      className="text-white"
                      style={styles.voiceDurationText}
                    >
                      {formatVoiceDuration(voiceState.durationSeconds)}
                    </Text>
                  </View>
                ) : (
                  <View
                    className="flex-1 flex-row items-center justify-between bg-[#181719] rounded-full border border-[#414141] px-4"
                    style={{ minHeight: 40 }}
                  >
                    <TouchableOpacity
                      onPress={() => {
                        void handleVoicePlayPause();
                      }}
                      disabled={isTranscribing}
                    >
                      {isTranscribing ? (
                        <ActivityIndicator size="small" color="white" />
                      ) : (
                        <Ionicons
                          name={
                            voiceState.uiState === "playing" ? "pause" : "play"
                          }
                          size={18}
                          color="white"
                        />
                      )}
                    </TouchableOpacity>
                    {!isTranscribing && (
                      <Text
                        className="text-white"
                        style={styles.voiceDurationText}
                      >
                        {formatVoiceDuration(voiceState.durationSeconds)}
                      </Text>
                    )}
                    <TouchableOpacity
                      onPress={() => {
                        void handleVoiceDiscard();
                      }}
                    >
                      <AntDesign name="close" size={18} color="white" />
                    </TouchableOpacity>
                  </View>
                )}

                {voiceState.uiState === "idle" && !hasMessage && (
                  <TouchableOpacity
                    onPress={() => {
                      void handleVoiceCaptionPress();
                    }}
                    className="bg-[#424242] rounded-full w-[36px] h-[36px] items-center justify-center"
                  >
                    <CustomIcon name="mic" size={23} color="white" />
                  </TouchableOpacity>
                )}

                {voiceState.uiState === "recording" && (
                  <TouchableOpacity
                    onPress={() => {
                      void handleVoiceStopPress();
                    }}
                    className="bg-[#424242] rounded-full w-[36px] h-[36px] items-center justify-center"
                  >
                    <CustomIcon name="square" size={14} color="white" />
                  </TouchableOpacity>
                )}

                {voiceState.uiState !== "recording" &&
                  (!isKeyboardVisible ? (
                    <TouchableOpacity
                      onPress={() => {
                        void handleSend();
                      }}
                      disabled={!canSend}
                      className="p-2 rounded-full"
                      style={[
                        styles.roundActionButton,
                        !canSend && styles.sendButtonDisabled,
                      ]}
                    >
                      <MaterialIcons name="send" size={23} color="white" />
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      onPress={() => Keyboard.dismiss()}
                      className="p-2 rounded-full"
                      style={styles.roundActionButton}
                    >
                      <Feather name="check" size={23} color="white" />
                    </TouchableOpacity>
                  ))}
              </View>
            </View>
          </Box>
        ) : (
          <Box className="flex-1" {...channelStepSwipeResponder.panHandlers}>
            <Box className="px-4 py-3 border-b border-outline-100">
              <ShareSearchInput
                placeholder={t("shareIntake.searchChannels", {
                  defaultValue: selectedProject?.name
                    ? `Search ${selectedProject.name}`
                    : "Search channels",
                  projectName: selectedProject?.name || "",
                })}
                value={channelSearchQuery}
                onChangeText={setChannelSearchQuery}
                editable={!isBusy}
              />
            </Box>

            <Box className="flex-1">
              <ShareChannelList
                projectId={selectedProjectId || ""}
                searchQuery={channelSearchQuery}
                selectedDestinationKey={selectedDestination?.key || null}
                disabled={isBusy}
                onDestinationSelect={handleDestinationSelect}
              />
            </Box>

            <View
              style={[
                styles.selectionFooter,
                {
                  paddingBottom: 16 + insets.bottom,
                  marginBottom: -insets.bottom,
                },
              ]}
            >
              <Text size="xs" className="text-typography-400 mb-1">
                {t("shareIntake.fileLabel", {
                  defaultValue: "Selected {{kind}}",
                  kind: fileKindLabel,
                })}
              </Text>
              <Text
                size="sm"
                className="text-typography-300 mb-3 font-semibold"
                numberOfLines={1}
              >
                {fileName}
              </Text>

              {sharedFiles.length > 1 && (
                <Text size="xs" className="text-typography-400 mb-2">
                  {t("shareIntake.firstFileOnly", {
                    defaultValue:
                      "Only the first shared photo or video will be sent in this version.",
                  })}
                </Text>
              )}

              <TouchableOpacity
                onPress={handleNextFromDestination}
                disabled={!selectedDestination || isBusy}
                style={[
                  styles.nextButton,
                  (!selectedDestination || isBusy) && styles.nextButtonDisabled,
                ]}
              >
                <Text className="text-white font-semibold">
                  {isImageShare
                    ? tCommon("actions.next", { defaultValue: "Next" })
                    : tCommon("actions.send", { defaultValue: "Send" })}
                </Text>
              </TouchableOpacity>
            </View>
          </Box>
        )}

        <ShareSendOverlay
          state={sendState}
          errorMessage={errorMessage}
          canRetry={canRetry}
          onRetry={retry}
          onCancel={handleErrorCancel}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tailwindColors.background.white,
  },
  composeScreenContainer: {
    flex: 1,
    backgroundColor: tailwindColors.background.dark,
  },
  headerSpacer: {
    width: 38,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  dismissButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#1B3E72",
    marginTop: 8,
  },
  searchInputContainer: {
    height: 42,
    borderWidth: 1,
    borderColor: tailwindColors.border[100],
    borderRadius: 12,
    backgroundColor: tailwindColors.background.white,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: tailwindColors.typography[900],
    fontSize: 14,
    paddingVertical: 0,
  },
  composeHeader: {
    backgroundColor: tailwindColors.background.dark,
  },
  composeHeaderTitle: {
    color: tailwindColors.typography[300],
  },
  composeContainer: {
    backgroundColor: tailwindColors.background.dark,
  },
  previewContainer: {
    flex: 1,
    backgroundColor: tailwindColors.background.dark,
    justifyContent: "center",
    alignItems: "center",
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  selectionFooter: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: tailwindColors.background.white,
    shadowColor: tailwindColors.typography[900],
    shadowOffset: {
      width: 0,
      height: -8,
    },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 14,
  },
  nextButton: {
    marginTop: 10,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: tailwindColors.info[500],
  },
  nextButtonDisabled: {
    opacity: 0.45,
  },
  bottomComposer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: tailwindColors.background.dark,
  },
  annotateButton: {
    borderRadius: 999,
    padding: 9,
    backgroundColor: "#454646",
  },
  previewActionButtons: {
    position: "absolute",
    right: 20,
    top: 16,
    gap: 8,
    zIndex: 20,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  roundActionButton: {
    backgroundColor: tailwindColors.info[500],
  },
  iosInputPadding: {
    paddingTop: 10,
    paddingBottom: 10,
  },
  voiceDurationText: {
    fontFamily: "ChivoMono",
    fontSize: 16,
  },
});
