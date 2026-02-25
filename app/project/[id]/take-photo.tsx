import type { Keyplan, Pin } from "@/api/keyplans";
import Logger from "@/api/Logger";
import { uploadFileToS3 } from "@/api/s3";
import type { Issue } from "@/api/task";
import AnimatedKeyboardAvoidingView from "@/components/AnimatedKeyboardAvoidingView";
import BottomSheet from "@/components/BottomSheet";
import ConstructionMap from "@/components/ConstructionMap";
import Container from "@/components/Container";
import CustomIcon from "@/components/CustomIcon/CustomIcon";
import ImageAnnotation from "@/components/ImageAnnotation";
import Input from "@/components/Input";
import LoadingIndicator from "@/components/LoadingIndicator";
import MultiPhotoGallery from "@/components/MultiPhotoGallery";
import OverlayBlurView from "@/components/OverlayBlurView";
import RoundedTransparentButton from "@/components/RoundedTransparentButton";
import Task from "@/components/Task";
import { Box } from "@/components/ui/box";
import { Button, ButtonText } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { SearchIcon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import useGetKeyplan, { GET_KEY_PLAN } from "@/hooks/react-query/useGetKeyplan";
import { useGetTaskByJQL } from "@/hooks/react-query/useGetTaskByJQL";
import { useCreatePin } from "@/hooks/react-query/usePinQuery";
import useKeyboardHeight from "@/hooks/useKeyboardHeight";
import { ZoomableImageView } from "@/local_packages/uikit-react-native/src/components/FileViewer/FileViewerContent";
import { projectState } from "@/recoil/projectState";
import { tempAtom } from "@/recoil/tempState";
import { languageState } from "@/recoil/languageAtom";
import { speechToText } from "@/api/Transcriptions";
import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system";
import { getFeatureFlag } from "@/utils/featureFlagStorage";
import { requestMediaLibraryPermission } from "@/utils/imagePicker";
import {
  AntDesign,
  Feather,
  Ionicons,
  MaterialCommunityIcons,
  MaterialIcons,
} from "@expo/vector-icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import classNames from "classnames";
import type { CameraCapturedPicture, CameraType } from "expo-camera";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Image, ImageBackground } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Pencil } from "lucide-react-native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Dimensions,
  FlatList,
  Keyboard,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useRecoilState, useRecoilValue } from "recoil";

const MIN_ZOOM = 0;
const MAX_ZOOM = 1;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const pinToPlanImage = require("@/assets/images/pin-to-plan.svg");

const CameraComponent = ({
  children,
  step,
  scale,
  facing,
  isFlashOn,
  cameraRef,
}: {
  children: React.ReactNode;
  step: "pre" | "post" | "anotation";
  scale: number;
  facing: CameraType;
  isFlashOn: boolean;
  cameraRef: React.RefObject<CameraView>;
}) => {
  if (step !== "pre") {
    return (
      <Box
        style={[{ flex: 1, position: "relative", backgroundColor: "#000000" }]}
      >
        {children}
      </Box>
    );
  }
  return (
    <CameraView
      zoom={scale}
      facing={facing}
      style={[{ flex: 1, position: "relative" }]}
      ratio="4:3"
      flash={isFlashOn ? "on" : "off"}
      ref={cameraRef}
      onCameraReady={() => {
        console.log("📷 [CameraComponent] Camera is ready");
      }}
      onMountError={(error) => {
        // This is an important error - send to Sentry
        Logger.error("📷 [CameraComponent] Camera mount error", error);
      }}
    >
      {children}
    </CameraView>
  );
};

const TakePhotoScreen = () => {
  const { t } = useTranslation("project");
  const { t: tErrors } = useTranslation("errors");
  const params = useLocalSearchParams();
  const fromChannel = params.fromChannel === "true";
  const [isLoadingIndicatorShown, setIsLoadingIndicatorShown] =
    useState<boolean>(false);
  const window = Dimensions.get("window");
  // Store initial window height to use when keyboard is visible (before it shrinks the view)
  const initialWindowHeight = useRef(window.height);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>("back");
  const [isFlashOn, setIsFlashOn] = useState<boolean>(false);
  const [isSearchPinEnabled, setIsSearchPinEnabled] = useState<boolean>(false);
  const [searchPinText, setSearchPinText] = useState("");
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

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
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const topSectionOpacity = useSharedValue(1);

  useEffect(() => {
    topSectionOpacity.value = withTiming(isKeyboardVisible ? 0 : 1, {
      duration: 10,
    });
  }, [isKeyboardVisible, topSectionOpacity]);

  const topSectionAnimatedStyle = useAnimatedStyle(() => ({
    opacity: topSectionOpacity.value,
  }));

  const messageRef = useRef<string>("");
  const [hasMessage, setHasMessage] = useState(false);
  const [step, setStep] = useState<"pre" | "post" | "anotation">("pre");
  const photoRef = useRef<CameraCapturedPicture | null>(null);
  const cameraRef = useRef<CameraView>({} as CameraView);
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [selectedKeyplan, setSelectedKeyplan] = useState<Keyplan | undefined>();
  const [selectedTask, setSelectedTask] = useState<Issue>();
  const project = useRecoilValue(projectState);
  const { inAppLanguage } = useRecoilValue(languageState);
  const [taskQuery, setTaskQuery] = useState(`project="${project!.name}"`);
  const [isTaskBottomSheetOpen, setIsTaskBottomSheetOpen] =
    useState<boolean>(false);
  const [isKeyplanBottomSheetOpen, setIsKeyPlanBottomSheetOpen] =
    useState<boolean>(false);
  const { data: tasks, isLoading: isTaskLoading } = useGetTaskByJQL(taskQuery);
  const prePinRef = useRef<Pin | undefined>(undefined);
  const [temp, setTemp] = useRecoilState(tempAtom);
  const queryClient = useQueryClient();
  const popOverRef = useRef();
  const { data, isLoading, refetch } = useGetKeyplan({ returnPin: false });
  const currentProjectKeyplans = (data?.keyplans || []).filter(
    ({ project_id: projectId }) => projectId === project!.jiraProjectId,
  );
  const createPinMutation = useCreatePin();
  const { data: currentUser } = useGetCurrentUser();
  const [photos, setPhotos] = useState<CameraCapturedPicture[]>([]);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const totalPhotos = photos.length;
  const isMultiPhoto = totalPhotos > 1;
  const [photoMessages, setPhotoMessages] = useState<string[]>([]);
  const [photoPins, setPhotoPins] = useState<Pin[] | boolean[]>([]);
  type VoicePhotoState = {
    uiState: "idle" | "recording" | "recorded" | "playing";
    durationSeconds: number;
    uri: string | null;
  };
  const [voicePhotoStates, setVoicePhotoStates] = useState<VoicePhotoState[]>(
    [],
  );
  const voiceRecordingRef = useRef<Audio.Recording | null>(null);
  const voiceSoundRef = useRef<Audio.Sound | null>(null);
  // Tracks the active URI per photo index — cleared on discard to cancel background transcription
  const voiceActiveURIRef = useRef<Map<number, string>>(new Map());
  const prevPhotoIndexRef = useRef(0);

  const getCurrentMessage = () => {
    if (isMultiPhoto) {
      return photoMessages[currentPhotoIndex] || "";
    }
    return messageRef.current;
  };

  const updateCurrentMessage = (text: string) => {
    if (isMultiPhoto) {
      setPhotoMessages((prev) => {
        const newMessages = [...prev];
        newMessages[currentPhotoIndex] = text;
        return newMessages;
      });
    } else {
      messageRef.current = text;
    }
  };

  // ── Per-photo voice helpers ─────────────────────────────────
  const EMPTY_VOICE: VoicePhotoState = {
    uiState: "idle",
    durationSeconds: 0,
    uri: null,
  };

  const getVoiceState = (index = currentPhotoIndex): VoicePhotoState =>
    voicePhotoStates[index] ?? EMPTY_VOICE;

  const patchVoiceState = (
    update: Partial<VoicePhotoState>,
    index = currentPhotoIndex,
  ) =>
    setVoicePhotoStates((prev) => {
      const next = [...prev];
      next[index] = { ...(next[index] ?? EMPTY_VOICE), ...update };
      return next;
    });

  // Derived values consumed by JSX (mirrors the old flat state variables)
  const voiceUIState = getVoiceState().uiState;
  const recordingSeconds = getVoiceState().durationSeconds;

  const formatVoiceDuration = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m} : ${s}`;
  };

  // ── Voice handlers ───────────────────────────────────────────

  // Start recording (idle → recording)
  const handleVoiceCaptionPress = async () => {
    if (getVoiceState().uiState !== "idle") return;
    const capturedIndex = currentPhotoIndex;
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
          patchVoiceState(
            {
              durationSeconds: Math.floor((status.durationMillis ?? 0) / 1000),
            },
            capturedIndex,
          );
        }
      });
      voiceRecordingRef.current = recording;
      patchVoiceState(
        { uiState: "recording", durationSeconds: 0 },
        capturedIndex,
      );
    } catch (error) {
      Logger.error("[TakePhoto] Failed to start voice recording", error);
    }
  };

  // Stop recording (recording → recorded) + transcribe in background
  const handleVoiceStopPress = async () => {
    const capturedIndex = currentPhotoIndex;
    if (getVoiceState(capturedIndex).uiState !== "recording") return;
    try {
      await voiceRecordingRef.current?.stopAndUnloadAsync();
      const uri = voiceRecordingRef.current?.getURI() ?? null;
      voiceRecordingRef.current = null;
      if (uri) voiceActiveURIRef.current.set(capturedIndex, uri);
      patchVoiceState({ uiState: "recorded", uri }, capturedIndex);

      // Transcribe in background — fills the input for this photo when done
      if (uri) {
        const fileInfo = await FileSystem.getInfoAsync(uri);
        const audioFile = {
          uri,
          name: "voice-caption.m4a",
          type: "audio/mp4",
          size: fileInfo.exists ? ((fileInfo as any).size ?? 0) : 0,
        } as unknown as File;
        const transcript = await speechToText(
          audioFile,
          "whisper-1",
          inAppLanguage,
        );
        // Only apply if user hasn't discarded this photo's recording
        if (
          transcript?.trim() &&
          voiceActiveURIRef.current.get(capturedIndex) === uri
        ) {
          if (isMultiPhoto) {
            setPhotoMessages((prev) => {
              const next = [...prev];
              next[capturedIndex] = transcript.trim();
              return next;
            });
          } else {
            messageRef.current = transcript.trim();
          }
          if (capturedIndex === currentPhotoIndex) setHasMessage(true);
        }
      }
    } catch (error) {
      Logger.error("[TakePhoto] Failed to stop voice recording", error);
      patchVoiceState({ uiState: "idle" }, capturedIndex);
    } finally {
      Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => {});
    }
  };

  // Play / pause the recorded clip for the current photo
  const handleVoicePlayPause = async () => {
    const capturedIndex = currentPhotoIndex;
    const voice = getVoiceState(capturedIndex);
    if (voice.uiState === "recorded") {
      if (!voice.uri) return;
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
        });
        const { sound } = await Audio.Sound.createAsync(
          { uri: voice.uri },
          { shouldPlay: true },
          (status) => {
            if (status.isLoaded && status.didJustFinish) {
              patchVoiceState({ uiState: "recorded" }, capturedIndex);
              sound.unloadAsync().catch(() => {});
              voiceSoundRef.current = null;
            }
          },
        );
        voiceSoundRef.current = sound;
        patchVoiceState({ uiState: "playing" }, capturedIndex);
      } catch (error) {
        Logger.error("[TakePhoto] Failed to play voice recording", error);
      }
    } else if (voice.uiState === "playing") {
      try {
        await voiceSoundRef.current?.pauseAsync();
        patchVoiceState({ uiState: "recorded" }, capturedIndex);
      } catch (error) {
        Logger.error("[TakePhoto] Failed to pause voice recording", error);
      }
    }
  };

  // Discard recording for current photo and return to normal text input
  const handleVoiceDiscard = async () => {
    const capturedIndex = currentPhotoIndex;
    voiceActiveURIRef.current.delete(capturedIndex);
    try {
      await voiceSoundRef.current?.stopAsync();
      await voiceSoundRef.current?.unloadAsync();
    } catch {
      // ignore cleanup errors
    }
    voiceSoundRef.current = null;
    patchVoiceState(EMPTY_VOICE, capturedIndex);
    if (isMultiPhoto) {
      setPhotoMessages((prev) => {
        const next = [...prev];
        next[capturedIndex] = "";
        return next;
      });
    } else {
      messageRef.current = "";
    }
    setHasMessage(false);
  };

  // Stop any active recording/playback when the user navigates to a different photo
  useEffect(() => {
    const prevIndex = prevPhotoIndexRef.current;
    prevPhotoIndexRef.current = currentPhotoIndex;
    if (prevIndex === currentPhotoIndex) return;

    setVoicePhotoStates((prev) => {
      const prevVoice = prev[prevIndex] ?? EMPTY_VOICE;
      if (prevVoice.uiState === "recording") {
        voiceRecordingRef.current?.stopAndUnloadAsync().catch(() => {});
        voiceRecordingRef.current = null;
        Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => {});
        const next = [...prev];
        next[prevIndex] = { ...prevVoice, uiState: "idle", durationSeconds: 0 };
        return next;
      }
      if (prevVoice.uiState === "playing") {
        voiceSoundRef.current?.pauseAsync().catch(() => {});
        voiceSoundRef.current = null;
        const next = [...prev];
        next[prevIndex] = { ...prevVoice, uiState: "recorded" };
        return next;
      }
      return prev;
    });

    // Sync hasMessage to the new photo's actual text so the mic button
    // shows/hides correctly for each photo independently.
    if (isMultiPhoto) {
      setHasMessage((photoMessages[currentPhotoIndex] ?? "").length > 0);
    }
  }, [currentPhotoIndex]);

  // Clean up audio resources on unmount
  useEffect(() => {
    return () => {
      voiceRecordingRef.current?.stopAndUnloadAsync().catch(() => {});
      voiceSoundRef.current?.unloadAsync().catch(() => {});
    };
  }, []);

  const openPhotoLibrary = async (): Promise<void> => {
    try {
      const hasPermission = await requestMediaLibraryPermission();
      if (!hasPermission) return;
      const isMultiImageEnabled = getFeatureFlag(
        "ENABLE_UPLOAD_MULTI_IMAGE_FLOW",
      );
      // Calculate current photo count for selection limit
      const currentPhotoCount =
        photos.length > 0 ? photos.length : photoRef.current ? 1 : 0;
      const maxSelection = 10 - currentPhotoCount;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: Platform.OS === "ios" ? 0.05 : 0.3,
        base64: true,
        allowsEditing: false,
        allowsMultipleSelection: isMultiImageEnabled,
        selectionLimit: isMultiImageEnabled ? maxSelection : 1,
      });
      if (result.canceled || !result.assets?.length) return;
      const selectedPhotos: CameraCapturedPicture[] = result.assets.map(
        (asset) => ({
          uri: asset.uri,
          width: asset.width,
          height: asset.height,
          base64: asset.base64 ?? undefined,
        }),
      );
      if (photos.length === 0 && photoRef.current) {
        const currentPhoto = photoRef.current;
        const currentMessage = messageRef.current || "";
        const allPhotos = [currentPhoto, ...selectedPhotos];
        setPhotos(allPhotos);
        setPhotoMessages([currentMessage, ...selectedPhotos.map(() => "")]);
        setCurrentPhotoIndex(1);
        setStep("post");
        photoRef.current = selectedPhotos[0];
      } else {
        const newStartIndex = photos.length;
        setPhotos((prev) => [...prev, ...selectedPhotos]);
        setPhotoMessages((prev) => [...prev, ...selectedPhotos.map(() => "")]);
        setCurrentPhotoIndex(newStartIndex);
        setStep("post");
        photoRef.current = selectedPhotos[0];
      }
    } catch (error) {
      Logger.error("[TakePhoto] Failed to open photo library", error);
    }
  };

  // Handle photo library selection when fromLibrary param is set
  useFocusEffect(
    useCallback(() => {
      const fromLibrary = params.fromLibrary === "true";
      if (
        fromLibrary &&
        photos.length === 0 &&
        temp.selectedPhotos?.length > 0
      ) {
        const selectedPhotos = temp.selectedPhotos as CameraCapturedPicture[];
        setPhotos(selectedPhotos);
        photoRef.current = selectedPhotos[0];
        setCurrentPhotoIndex(0);
        setPhotoMessages(selectedPhotos.map(() => ""));
        setPhotoPins(selectedPhotos.map(() => false));
        setStep("post");
        setTemp((prev) => ({
          ...prev,
          selectedPhotos: undefined,
          currentPhotoIndex: undefined,
        }));
      } else if (
        fromLibrary &&
        !photoRef.current &&
        !temp.selectedPhotos?.length
      ) {
        router.back();
      }
    }, [params.fromLibrary, temp.selectedPhotos, setTemp, photos.length]),
  );

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  const [scale, setScale] = React.useState(0);
  const lastScale = useRef<number>(0);
  const pinchGesture = React.useMemo(
    () =>
      Gesture.Pinch()
        .enabled(step === "pre")
        .runOnJS(true)
        .onBegin((e) => {
          lastScale.current = e.scale;
        })
        .onUpdate((e) => {
          const difference = (e.scale - lastScale.current) / 5;

          setScale(clamp(difference, MIN_ZOOM, MAX_ZOOM));
        }),
    [step],
  );

  const keyplans =
    !isSearchPinEnabled || !searchPinText
      ? currentProjectKeyplans
      : currentProjectKeyplans.filter((keyplan) =>
          keyplan.miscellaneous.filename.includes(searchPinText),
        );
  const annotationButton = (
    <TouchableOpacity onPress={() => setStep("anotation")}>
      <Pencil size={24} color={tailwindColors.info[500]} />
    </TouchableOpacity>
  );

  useEffect(() => {
    if (step === "pre") {
      setIsBottomSheetOpen(false);
    }
  }, [step]);

  const { mutate: uploadS3AndCreatePin, isPending } = useMutation({
    retry: 2,
    retryDelay: 1000,
    mutationFn: async ({ coordinate }: { coordinate?: Pin }) => {
      if (!coordinate) {
        return null;
      }

      const photoExtensions = photoRef.current!.uri!.split(".").at(-1);
      const fileKey = `${new Date().getTime()}.${photoExtensions}`;
      let pinResponse = null;
      if (selectedKeyplan?.id) {
        pinResponse = await createPinMutation.mutateAsync({
          coordinate,
          taskId: selectedTask?.id || null,
          keyplanId: selectedKeyplan.id,
        });
      }
      await uploadFileToS3({
        content: photoRef.current!.uri!,
        pinId: pinResponse?.pin?.insertId,
        fileName: fileKey,
        metaData: {
          message: messageRef.current || "",
          createdby: currentUser?.user_uuid,
        },
        resourceType: "pinImage",
        project: project!.jiraProjectId,
      });

      return coordinate;
    },
    onSuccess: (coordinate) => {
      queryClient.removeQueries({ queryKey: [GET_KEY_PLAN], exact: true });
      setIsBottomSheetOpen(false);

      if (temp.onSendPressed) {
        const currentMessageText = getCurrentMessage();
        temp.onSendPressed(coordinate, photoRef.current, currentMessageText);
        setTemp({
          ...temp,
          onSendPressed: undefined,
        });
      } else {
        router.push("/project");
      }
    },
    onError: (error) => {
      // @ts-ignore
      console.log(error);
    },
  });

  const handleNewPinPress = (newPin?: Pin) => {
    if (photoRef.current?.uri) {
      const currentMessageText = getCurrentMessage();
      // If coming from channel, return immediately without running API
      if (fromChannel && temp.onSendPressed) {
        // Multi-photo mode: send all photos at once
        if (isMultiPhoto) {
          const allPhotosData = photos.map((photo, index) => ({
            photo,
            pin: photoPins[index] || undefined,
            message: photoMessages[index] || "",
          }));

          temp.onSendPressed(
            newPin || undefined,
            photoRef.current,
            currentMessageText,
            allPhotosData,
          );
          setTemp({
            ...temp,
            onSendPressed: undefined,
          });
          setIsBottomSheetOpen(false);
          return;
        }

        // Single photo mode
        temp.onSendPressed(photoPins[0], photoRef.current, currentMessageText);
        setTemp({
          ...temp,
          onSendPressed: undefined,
        });
        setIsBottomSheetOpen(false);
        return;
      }
      // Normal flow: run API
      uploadS3AndCreatePin({
        coordinate: newPin,
      });
    }
  };

  const fromLibrary = params.fromLibrary === "true";
  if (!fromLibrary && !permission) {
    // Camera permissions are still loading.
    return <Box className="bg-background-white" />;
  }

  if (!fromLibrary && permission && !permission.granted) {
    return (
      <Box className="flex-1 justify-center items-center px-4">
        <Text size="lg" className="text-center">
          This feature requires camera access to take photos. Please enable
          camera permissions to continue.
        </Text>
        <HStack className="gap-4 mt-4">
          {!permission.canAskAgain ? (
            <Button
              className="bg-primary-0"
              onPress={() => Linking.openSettings()}
            >
              <ButtonText className="color-typography-white">
                Open Settings
              </ButtonText>
            </Button>
          ) : null}
          {permission.canAskAgain ? (
            <Button className="bg-primary-0" onPress={requestPermission}>
              <ButtonText className="color-typography-white">
                Continue
              </ButtonText>
            </Button>
          ) : null}
        </HStack>
      </Box>
    );
  }

  const toggleCameraFacing = () => {
    setFacing((current) => (current === "back" ? "front" : "back"));
  };

  const goToCamera = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) return;
    }
    setStep("pre");
  };

  const renderContent = () => {
    if (step === "anotation") {
      return (
        <SafeAreaView className="flex-1">
          <ImageAnnotation
            onClose={() => setStep("post")}
            onSave={(image) => {
              photoRef.current = image;
              // Sync annotated image back to photos array for multi-photo mode
              if (isMultiPhoto) {
                setPhotos((prev) => {
                  const updated = [...prev];
                  updated[currentPhotoIndex] = image;
                  return updated;
                });
              }
              setStep("post");
            }}
            imageUri={photoRef.current?.uri || ""}
          />
        </SafeAreaView>
      );
    }

    if (photoPins[currentPhotoIndex] && step !== "pre") {
      return (
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <AnimatedKeyboardAvoidingView className="flex-1 flex-col">
            <Box className="flex flex-1 flex-col justify-between">
              <Container
                as={HStack}
                className="items-centerw-full flex-row justify-between pb-4 bg-black items-center gap-4"
                style={{
                  paddingTop: insets.top,
                }}
              >
                <TouchableOpacity
                  onPress={async () => {
                    setPhotoPins((prev) => {
                      const newPins = [...prev];
                      newPins[currentPhotoIndex] = false;
                      return newPins;
                    });
                    setSelectedKeyplan(undefined);
                    setStep("post");
                  }}
                >
                  <Ionicons
                    name="chevron-back-outline"
                    size={20}
                    color={tailwindColors.typography[300]}
                  />
                </TouchableOpacity>
                <Text
                  isTruncated
                  size="lg"
                  numberOfLines={1}
                  className="text-typography-300 w-full overflow-hidden flex-1 text-center"
                >
                  Image pin to {selectedKeyplan?.miscellaneous?.filename}
                </Text>
                <TouchableOpacity
                  onPress={async () => {
                    Keyboard.dismiss();
                    setIsBottomSheetOpen(true);
                    setIsTaskBottomSheetOpen(false);
                    setIsKeyPlanBottomSheetOpen(false);
                  }}
                >
                  <CustomIcon
                    name="edit-map"
                    size={28}
                    color={tailwindColors.typography[300]}
                  />
                </TouchableOpacity>
              </Container>
              <HStack className="pt-4 w-full justify-end items-start flex-1">
                <TouchableOpacity
                  onPress={() => {
                    Keyboard.dismiss();
                    setIsBottomSheetOpen(true);
                  }}
                >
                  <Image
                    source={pinToPlanImage}
                    style={{ width: 141, height: 92 }}
                  />
                </TouchableOpacity>
              </HStack>
              <Container className="flex flex-col bg-black">
                <HStack
                  className="justify-between gap-2 py-2 items-center"
                  style={{ paddingBottom: insets.bottom }}
                >
                  {/*annotationButton*/}
                  <TouchableOpacity
                    className="bg-[#424242] p-2 rounded-full"
                    onPress={goToCamera}
                    disabled={totalPhotos >= 10}
                    style={{ opacity: totalPhotos >= 10 ? 0.4 : 1 }}
                  >
                    <MaterialCommunityIcons
                      name="camera-plus-outline"
                      size={23}
                      color="white"
                      className="-translate-x-[1px]"
                    />
                  </TouchableOpacity>
                  {voiceUIState === "idle" ? (
                    <Input
                      key={
                        isMultiPhoto
                          ? `photo-input-${currentPhotoIndex}`
                          : "single-photo-input"
                      }
                      placeholder={t("takePhoto.enterMessage")}
                      fieldClassName="text-white"
                      className="bg-[#181719] rounded-full border border-[#414141] flex-1 px-3"
                      multilineAutoHeight
                      minHeight={40}
                      maxHeight={60}
                      value={isMultiPhoto ? getCurrentMessage() : undefined}
                      fieldProps={{
                        defaultValue: isMultiPhoto
                          ? undefined
                          : messageRef.current,
                        multiline: true,
                        numberOfLines: 3,
                        keyboardAppearance: "dark",
                        onChangeText: (text: string) => {
                          updateCurrentMessage(text);
                          setHasMessage(text.length > 0);
                        },
                        ...(Platform.OS === "ios" && {
                          style: styles.iosInputPadding,
                        }),
                      }}
                    />
                  ) : voiceUIState === "recording" ? (
                    <View className="flex-1 flex-row items-center justify-center gap-2 bg-[#181719] rounded-full border border-[#414141] h-10">
                      <View className="w-2 h-2 rounded-full bg-red-500" />
                      <Text className="text-white text-sm font-medium">
                        {formatVoiceDuration(recordingSeconds)}
                      </Text>
                    </View>
                  ) : (
                    <View className="flex-1 flex-row items-center justify-between bg-[#181719] rounded-full border border-[#414141] h-10 px-4">
                      <TouchableOpacity onPress={handleVoicePlayPause}>
                        <Ionicons
                          name={voiceUIState === "playing" ? "pause" : "play"}
                          size={18}
                          color="white"
                        />
                      </TouchableOpacity>
                      <Text className="text-white text-sm font-medium">
                        {formatVoiceDuration(recordingSeconds)}
                      </Text>
                      <TouchableOpacity onPress={handleVoiceDiscard}>
                        <AntDesign name="close" size={18} color="white" />
                      </TouchableOpacity>
                    </View>
                  )}
                  {voiceUIState === "idle" && !hasMessage && (
                    <Animated.View
                      entering={FadeIn.duration(200)}
                      exiting={FadeOut.duration(200)}
                    >
                      <TouchableOpacity
                        onPress={handleVoiceCaptionPress}
                        className="bg-[#424242] p-2 rounded-full"
                      >
                        <Ionicons name="mic-outline" size={23} color="white" />
                      </TouchableOpacity>
                    </Animated.View>
                  )}
                  {voiceUIState === "recording" && (
                    <TouchableOpacity
                      onPress={handleVoiceStopPress}
                      className="bg-[#424242] p-2 rounded-full"
                    >
                      <Ionicons name="square" size={20} color="white" />
                    </TouchableOpacity>
                  )}
                  {voiceUIState !== "recording" &&
                    (temp.onSendPressed && !isKeyboardVisible ? (
                      <TouchableOpacity
                        onPress={() =>
                          handleNewPinPress(photoPins[currentPhotoIndex] as Pin)
                        }
                        className="bg-[#0da6f2] p-2 rounded-full"
                      >
                        <MaterialIcons name="send" size={23} color="white" />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        onPress={() => Keyboard.dismiss()}
                        className="bg-[#0da6f2] p-2 rounded-full"
                      >
                        <AntDesign name="check" size={23} color="white" />
                      </TouchableOpacity>
                    ))}
                </HStack>
              </Container>
            </Box>
          </AnimatedKeyboardAvoidingView>
        </TouchableWithoutFeedback>
      );
    }

    if (step === "post") {
      return (
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View style={StyleSheet.absoluteFillObject}>
            {/* Top section - hidden visually when keyboard is visible, but keeps its height */}
            <Animated.View
              pointerEvents={isKeyboardVisible ? "none" : "auto"}
              style={[
                {
                  paddingTop: insets.top,
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  zIndex: 10,
                },
                topSectionAnimatedStyle,
              ]}
            >
              <Container as={VStack} className="bg-black py-2 gap-6">
                <HStack className="items-center flex-row justify-between">
                  <TouchableOpacity
                    onPress={async () => {
                      if (isSearchPinEnabled) {
                        setIsSearchPinEnabled(false);
                        return;
                      }
                      messageRef.current = "";
                      if (fromLibrary) {
                        router.back();
                        return;
                      }
                      setStep("pre");
                    }}
                  >
                    <Ionicons
                      name="chevron-back-outline"
                      size={20}
                      color={tailwindColors.typography[300]}
                    />
                  </TouchableOpacity>
                  {!isSearchPinEnabled ? (
                    <Text size="lg" className="text-typography-300">
                      Pin Image to Plan
                    </Text>
                  ) : (
                    <Input
                      icon={SearchIcon}
                      placeholder={t("takePhoto.searchPlanToPin")}
                      fieldProps={{
                        value: searchPinText,
                        onChangeText(text) {
                          setSearchPinText(text);
                        },
                      }}
                    />
                  )}
                  {!isSearchPinEnabled && (
                    <TouchableOpacity
                      onPress={() => {
                        setIsSearchPinEnabled(true);
                      }}
                    >
                      <AntDesign
                        name="search1"
                        size={20}
                        color={tailwindColors.typography[300]}
                      />
                    </TouchableOpacity>
                  )}
                </HStack>

                <Box className="w-full">
                  <FlatList
                    horizontal
                    data={keyplans}
                    contentContainerClassName="gap-3"
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        onPress={() => {
                          setSelectedKeyplan(item);
                          setIsKeyPlanBottomSheetOpen(true);
                        }}
                      >
                        <VStack className="w-[111] h-[90]">
                          <ImageBackground
                            source={{ uri: item.thumbnail }}
                            resizeMode="cover"
                            style={{
                              backgroundColor: "white",
                              borderRadius: 5,
                              overflow: "hidden",
                              borderWidth: 1,
                              borderColor: "#E6E6E6",
                            }}
                          >
                            <Box className="w-[111] h-[72] aspect-video" />
                          </ImageBackground>
                          <Text
                            numberOfLines={1}
                            isTruncated
                            size="sm"
                            className="text-typography-700 mt-2 font-medium w-fit py-[1px] px-[12px] overflow-visible absolute top-[50%] left-[50%] -translate-x-1/2 -translate-y-[-50%] bg-background-100 border border-[#D3D3D3] rounded-full text"
                          >
                            {item.miscellaneous.filename.split(".")[0]}
                          </Text>
                        </VStack>
                      </TouchableOpacity>
                    )}
                    keyExtractor={(item) => `${item.id}`}
                  />
                </Box>
              </Container>
            </Animated.View>

            {/* Bottom input section - positioned above keyboard */}
            <View
              style={{
                position: "absolute",
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 10,
              }}
            >
              <Container className="flex flex-col bg-transparent">
                <HStack
                  className="justify-between gap-2 py-2 items-center"
                  style={{
                    paddingBottom: isKeyboardVisible ? 8 : insets.bottom,
                  }}
                >
                  <TouchableOpacity
                    onPress={goToCamera}
                    className="bg-[#424242] p-2 rounded-full"
                    disabled={totalPhotos >= 10}
                    style={{ opacity: totalPhotos >= 10 ? 0.4 : 1 }}
                  >
                    <MaterialCommunityIcons
                      name="camera-plus-outline"
                      size={23}
                      color="white"
                      className="-translate-x-[1px]"
                    />
                  </TouchableOpacity>
                  {voiceUIState === "idle" ? (
                    <Input
                      key={
                        isMultiPhoto
                          ? `photo-input-${currentPhotoIndex}`
                          : "single-photo-input"
                      }
                      placeholder={t("takePhoto.enterMessage")}
                      fieldClassName="text-white"
                      className="bg-[#181719] rounded-full border border-[#414141] flex-1 px-3"
                      multilineAutoHeight
                      minHeight={40}
                      maxHeight={60}
                      value={isMultiPhoto ? getCurrentMessage() : undefined}
                      fieldProps={{
                        defaultValue: isMultiPhoto
                          ? undefined
                          : messageRef.current,
                        multiline: true,
                        numberOfLines: 3,
                        keyboardAppearance: "dark",
                        onChangeText: (text: string) => {
                          updateCurrentMessage(text);
                          setHasMessage(text.length > 0);
                        },
                        ...(Platform.OS === "ios" && {
                          style: styles.iosInputPadding,
                        }),
                      }}
                    />
                  ) : voiceUIState === "recording" ? (
                    <View className="flex-1 flex-row items-center justify-center gap-2 bg-[#181719] rounded-full border border-[#414141] h-10">
                      <View className="w-2 h-2 rounded-full bg-red-500" />
                      <Text className="text-white text-sm font-medium">
                        {formatVoiceDuration(recordingSeconds)}
                      </Text>
                    </View>
                  ) : (
                    <View className="flex-1 flex-row items-center justify-between bg-[#181719] rounded-full border border-[#414141] h-10 px-4">
                      <TouchableOpacity onPress={handleVoicePlayPause}>
                        <Ionicons
                          name={voiceUIState === "playing" ? "pause" : "play"}
                          size={18}
                          color="white"
                        />
                      </TouchableOpacity>
                      <Text className="text-white text-sm font-medium">
                        {formatVoiceDuration(recordingSeconds)}
                      </Text>
                      <TouchableOpacity onPress={handleVoiceDiscard}>
                        <AntDesign name="close" size={18} color="white" />
                      </TouchableOpacity>
                    </View>
                  )}
                  {voiceUIState === "idle" && !hasMessage && (
                    <Animated.View
                      entering={FadeIn.duration(200)}
                      exiting={FadeOut.duration(200)}
                    >
                      <TouchableOpacity
                        onPress={handleVoiceCaptionPress}
                        className="bg-[#424242] p-2 rounded-full"
                      >
                        <Ionicons name="mic-outline" size={23} color="white" />
                      </TouchableOpacity>
                    </Animated.View>
                  )}
                  {voiceUIState === "recording" && (
                    <TouchableOpacity
                      onPress={handleVoiceStopPress}
                      className="bg-[#424242] p-2 rounded-full"
                    >
                      <Ionicons name="square" size={20} color="white" />
                    </TouchableOpacity>
                  )}
                  {voiceUIState !== "recording" &&
                    (temp.onSendPressed && !isKeyboardVisible ? (
                      <TouchableOpacity
                        onPress={() => handleNewPinPress()}
                        className="bg-[#0da6f2] p-2 rounded-full"
                      >
                        <MaterialIcons name="send" size={23} color="white" />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        onPress={() => Keyboard.dismiss()}
                        className="bg-[#0da6f2] p-2 rounded-full"
                      >
                        <Feather name="check" size={23} color="white" />
                      </TouchableOpacity>
                    ))}
                </HStack>
              </Container>
            </View>
          </View>
        </TouchableWithoutFeedback>
      );
    }

    return (
      <SafeAreaView className="flex-1 flex-col">
        <Box className="flex-1 flex flex-col justify-between items-center">
          <Container className="w-full flex flex-row justify-between items-center">
            <RoundedTransparentButton
              icon={<AntDesign name="left" size={20} color="#FFFFFF" />}
              onPress={() => router.back()}
            />

            <HStack className="gap-2">
              <RoundedTransparentButton
                icon={
                  <Ionicons
                    name={isFlashOn ? "flash" : "flash-off"}
                    size={20}
                    color="#FFFFFF"
                  />
                }
                className={classNames({
                  "bg-warning-500": isFlashOn,
                })}
                onPress={() => setIsFlashOn(!isFlashOn)}
              />
              <RoundedTransparentButton
                icon={<Ionicons name="reload" size={20} color="#FFFFFF" />}
                onPress={toggleCameraFacing}
              />
            </HStack>
          </Container>
          <Container className="w-full">
            <HStack className="items-center justify-between">
              {/* Gallery button */}
              <RoundedTransparentButton
                icon={
                  <Ionicons name="images-outline" size={20} color="#FFFFFF" />
                }
                onPress={openPhotoLibrary}
              />
              {/* Shutter button */}
              <TouchableOpacity
                onPress={async () => {
                  console.log("📷 [TakePhoto] Capture button pressed", {
                    platform: Platform.OS,
                    cameraRefExists: !!cameraRef.current,
                    facing,
                    isFlashOn,
                  });
                  try {
                    console.log("📷 [TakePhoto] Calling takePictureAsync...", {
                      quality: Platform.OS === "ios" ? 0.05 : 0.3,
                      base64: true,
                    });
                    const startTime = Date.now();
                    const data = await cameraRef.current?.takePictureAsync({
                      base64: true,
                      quality: Platform.OS === "ios" ? 0.05 : 0.3,
                    });
                    const duration = Date.now() - startTime;
                    console.log("📷 [TakePhoto] takePictureAsync completed", {
                      duration: `${duration}ms`,
                      hasData: !!data,
                      hasUri: !!data?.uri,
                      uriLength: data?.uri?.length,
                      hasBase64: !!data?.base64,
                      width: data?.width,
                      height: data?.height,
                    });
                    if (data?.uri) {
                      if (photos.length >= 1) {
                        console.log("huhu hehe");
                        const newStartIndex = photos.length;
                        setPhotos((prev) => [...prev, data]);
                        setPhotoMessages((prev) => [...prev, ""]);
                        setCurrentPhotoIndex(newStartIndex);
                        setStep("post");
                        photoRef.current = data;
                      }
                      if (photos.length === 0 && photoRef.current) {
                        const currentPhoto = photoRef.current;
                        setPhotos([currentPhoto, data]);
                        setPhotoMessages([messageRef.current || "", ""]);
                        setCurrentPhotoIndex(1);
                        setStep("post");
                        photoRef.current = data;
                        cameraRef.current?.pausePreview();
                        return;
                      }
                      console.log(
                        "📷 [TakePhoto] Photo captured successfully, URI:",
                        data.uri.substring(0, 100),
                      );
                      photoRef.current = data;
                      console.log("📷 [TakePhoto] Pausing camera preview...");
                      cameraRef.current?.pausePreview();
                      console.log("📷 [TakePhoto] Setting step to post");
                      setStep("post");
                    } else {
                      console.log(
                        "📷 [TakePhoto] Warning: No URI in captured photo data",
                        { data },
                      );
                    }
                  } catch (error) {
                    // Important error - send to Sentry
                    Logger.error(
                      "📷 [TakePhoto] takePictureAsync failed",
                      error,
                    );
                    Alert.alert(tErrors("takePhoto.failedToTakePicture"));
                  }
                }}
                className="p-[2] ml-5 rounded-full border-4 border-white opacity-85 flex justify-center items-center"
              >
                <Box className="p-8 rounded-full bg-background-white" />
              </TouchableOpacity>
              {photoRef.current?.uri ? (
                <TouchableOpacity onPress={() => setStep("post")}>
                  <Box
                    className={"rounded-xl overflow-hidden"}
                    style={{
                      width: 60,
                      height: 60,
                      borderWidth: 1,
                      borderColor: "#dddcdb",
                    }}
                  >
                    <Image
                      source={photoRef.current?.uri}
                      className="w-full h-full"
                      style={{ opacity: 1 }}
                    />
                  </Box>
                  {totalPhotos > 1 && (
                    <Box
                      className="absolute -top-2 -right-2 bg-info-500 rounded-full items-center justify-center"
                      style={{ width: 24, height: 24 }}
                    >
                      <Text
                        size="lg"
                        className="text-white font-bold"
                        style={{ marginTop: -2 }}
                      >
                        {totalPhotos}
                      </Text>
                    </Box>
                  )}
                </TouchableOpacity>
              ) : (
                <Box style={{ marginRight: 60 }}></Box>
              )}
            </HStack>
          </Container>
        </Box>
      </SafeAreaView>
    );
  };

  return (
    <>
      <GestureDetector gesture={pinchGesture}>
        <View collapsable={false} style={{ flex: 1 }}>
          <CameraComponent
            step={step}
            scale={scale}
            facing={facing}
            isFlashOn={isFlashOn}
            cameraRef={cameraRef}
          >
            <Box
              pointerEvents="box-none"
              style={[
                // Only use absoluteFillObject when keyboard is not visible or not on Android
                // On Android with keyboard visible, we need custom positioning
                Platform.OS === "android" &&
                isKeyboardVisible &&
                step === "post"
                  ? {
                      position: "absolute",
                      top: 0,
                      left: 0,
                      right: 0,
                      height: initialWindowHeight.current,
                      backgroundColor: "black",
                    }
                  : StyleSheet.absoluteFillObject,
                // Always set black background for post step
                !["pre", "anotation"].includes(step) && {
                  backgroundColor: "black",
                },
              ]}
            >
              {!["pre", "anotation"].includes(step) && (
                <>
                  <ZoomableImageView
                    resizeMode="contain"
                    onLoadEnd={() => {}}
                    source={{ uri: photoRef.current?.uri }}
                    style={StyleSheet.absoluteFillObject}
                  />
                  {/* Dark overlay when keyboard is visible */}
                  {isKeyboardVisible && (
                    <Animated.View
                      entering={FadeIn.duration(150)}
                      exiting={FadeOut.duration(150)}
                      style={[
                        StyleSheet.absoluteFillObject,
                        {
                          backgroundColor: "rgba(0, 0, 0, 0.5)",
                        },
                      ]}
                      pointerEvents="none"
                    />
                  )}
                </>
              )}
            </Box>
            {!["pre", "anotation"].includes(step) && !isKeyboardVisible && (
              <TouchableOpacity
                onPress={() => setStep("anotation")}
                style={{
                  position: "absolute",
                  top: "24%",
                  right: "5%",
                  borderRadius: 999,
                  padding: 9,
                  backgroundColor: "#454646",
                  zIndex: 100,
                }}
              >
                <Pencil size={18} color="white" />
              </TouchableOpacity>
            )}
            {renderContent()}
            {/* Floating multi-photo gallery */}
            {isMultiPhoto &&
              step !== "anotation" &&
              step !== "pre" &&
              !isKeyboardVisible && (
                <Box className="absolute bottom-24 left-4 right-4 z-10">
                  <MultiPhotoGallery
                    photos={photos}
                    currentPhotoIndex={currentPhotoIndex}
                    onSelectPhoto={(index, photo) => {
                      setCurrentPhotoIndex(index);
                      photoRef.current = photo;
                      setSelectedKeyplan(undefined);
                      prePinRef.current = undefined;
                    }}
                    onDeletePhoto={(index) => {
                      const newPhotos = photos.filter((_, i) => i !== index);
                      if (newPhotos.length === 0) {
                        router.back();
                        return;
                      }
                      setPhotoMessages((prev) =>
                        prev.filter((_, i) => i !== index),
                      );
                      setPhotoPins((prev) =>
                        prev.filter((_, i) => i !== index),
                      );
                      const newIndex =
                        index >= newPhotos.length
                          ? newPhotos.length - 1
                          : index;
                      setPhotos(newPhotos);
                      setCurrentPhotoIndex(newIndex);
                      photoRef.current = newPhotos[newIndex];
                    }}
                  />
                </Box>
              )}
          </CameraComponent>
        </View>
      </GestureDetector>
      {isBottomSheetOpen && (
        <OverlayBlurView>
          <BottomSheet
            enableDynamicSizing
            onClose={() => setIsBottomSheetOpen(false)}
            enablePanDownToClose
          >
            <Container
              as={VStack}
              className="gap-1"
              style={{
                paddingBottom: Platform.OS === "android" ? 16 : insets.bottom,
              }}
            >
              <Heading>{t("takePhoto.managePin")}</Heading>
              <Text>{t("takePhoto.changePinLocation")}</Text>
              <Button
                className="bg-secondary-300"
                onPress={() => {
                  setIsKeyPlanBottomSheetOpen(true);
                  setIsBottomSheetOpen(false);
                }}
              >
                <ButtonText className="text-typography-800">
                  Edit pin location on plan
                </ButtonText>
              </Button>
              <Button
                className="bg-error-500"
                onPress={() => {
                  prePinRef.current = undefined;
                  setPhotoPins((prev) => {
                    const newPins = [...prev];
                    newPins[currentPhotoIndex] = false;
                    return newPins;
                  });
                  setSelectedTask(undefined);
                  setIsBottomSheetOpen(false);
                }}
              >
                <ButtonText className="text-typography-white">
                  Delete the pin
                </ButtonText>
              </Button>
            </Container>
          </BottomSheet>
        </OverlayBlurView>
      )}
      {isKeyplanBottomSheetOpen && (
        <OverlayBlurView>
          <BottomSheet
            enableDynamicSizing
            onClose={() => setIsKeyPlanBottomSheetOpen(false)}
          >
            <Container
              as={VStack}
              className="gap-1"
              style={{
                paddingBottom: Platform.OS === "android" ? 16 : insets.bottom,
              }}
            >
              <Heading>{t("takePhoto.imageLocation")}</Heading>
              <Text numberOfLines={1}>{`${
                selectedKeyplan?.miscellaneous.filename
              } - Level ${selectedKeyplan!.level}`}</Text>
              <Box className="h-[300] w-full justify-center">
                <ConstructionMap
                  initialPin={photoPins[currentPhotoIndex] as Pin}
                  key={selectedKeyplan!.presigned_url}
                  url={selectedKeyplan!.presigned_url}
                  onNewPinPress={(pin) => {
                    prePinRef.current = {
                      ...pin,
                      keyplan_id: selectedKeyplan!.id,
                    };
                  }}
                />
              </Box>
              <HStack className="w-full flex gap-4 pt-4">
                <Button
                  className="flex-1 bg-secondary-300 color-typography-800"
                  onPress={() => {
                    prePinRef.current = undefined;
                    setIsKeyPlanBottomSheetOpen(false);
                  }}
                >
                  <ButtonText>Cancel</ButtonText>
                </Button>
                <Button
                  className="flex-1 bg-info-500"
                  onPress={() => {
                    setPhotoPins((prev) => {
                      const newPins = [...prev];
                      newPins[currentPhotoIndex] = prePinRef.current as Pin;
                      return newPins;
                    });
                    setIsKeyPlanBottomSheetOpen(false);
                  }}
                >
                  <ButtonText className="color-white">Confirm</ButtonText>
                </Button>
              </HStack>
            </Container>
          </BottomSheet>
        </OverlayBlurView>
      )}
      {isTaskBottomSheetOpen && (
        <OverlayBlurView>
          <BottomSheet
            snapPoints={["80%"]}
            index={0}
            onClose={() => setIsTaskBottomSheetOpen(false)}
          >
            <Container
              as={VStack}
              className="gap-1 flex-1 w-full h-full"
              style={{ paddingBottom: insets.bottom }}
            >
              <HStack className="justify-center pb-3 items-start w-full flex relative">
                <TouchableOpacity
                  className="absolute left-0"
                  onPress={() => setIsTaskBottomSheetOpen(false)}
                >
                  <Text className="text-info-500 text-lg font-medium">
                    Cancel
                  </Text>
                </TouchableOpacity>
                <Text size="lg" className="font-medium">
                  Select task to add image
                </Text>
              </HStack>
              <Input
                fieldProps={{
                  onChangeText(text) {
                    if (!text) {
                      setTaskQuery(`project=Onsite`);
                      return;
                    }

                    setTaskQuery(`project=Onsite AND summary ~ ${text}`);
                  },
                }}
                icon={SearchIcon}
                placeholder={t("takePhoto.searchRecentTasks")}
                className="mb-4"
              />
            </Container>
            <ScrollView
              className={classNames("flex-1", isTaskLoading && "opacity-65")}
              showsVerticalScrollIndicator={false}
            >
              <Container>
                <Text size="md" className="text-typography-600 pb-2">
                  Last viewed
                </Text>
                {(tasks?.issues || []).map((value, index) => (
                  <Task
                    issue={value}
                    key={index}
                    onPress={() => {
                      setSelectedTask(value);
                      setIsTaskBottomSheetOpen(false);
                    }}
                  />
                ))}
              </Container>
            </ScrollView>
          </BottomSheet>
        </OverlayBlurView>
      )}
      {!fromChannel && (isLoadingIndicatorShown || isLoading || isPending) && (
        <LoadingIndicator mode="light" />
      )}
    </>
  );
};

const styles = StyleSheet.create({
  iosInputPadding: {
    paddingTop: 10,
    paddingBottom: 10,
  },
});

export default TakePhotoScreen;
