/* eslint-disable react-hooks/exhaustive-deps */
import { sendAnthropicRequest } from "@/api/anthropicAPI";
import type { Pin } from "@/api/keyplans";
import Logger from "@/api/Logger";
import type { Project } from "@/api/projects";
import type { S3UploadMetadata } from "@/api/s3";
import { uploadFileToS3, uploadImageToCloudflare } from "@/api/s3";
import {
  compressVideoForSendbird,
  getFileSizeInMB,
  getTaskSuggestionByUUID,
  isVideoFile,
  uploadVideoWithBlobUtil,
} from "@/api/sitewalk";
import type { Issue, JiraCustomField } from "@/api/task";
import { createTask, getTaskById, isTaskDone, updateTask } from "@/api/task";
import { speechToText } from "@/api/Transcriptions";
import AnimatedKeyboardAvoidingView from "@/components/AnimatedKeyboardAvoidingView";
import AudioMessageRenderer from "@/components/AudioMessageRenderer";
import AudioPlayer from "@/components/AudioPlayer";
import CustomGroupChannelHeader from "@/components/CustomGroupChannelHeader";
import CustomImagePreviewModal from "@/components/CustomImagePreviewModal";
import type { GalleryMediaItem } from "@/components/ImageGridView";
import ImageGridView from "@/components/ImageGridView";
import type { ChannelTask } from "@/components/IssueChipPopover";
import IssueChipPopover from "@/components/IssueChipPopover";
import LoadingIndicator from "@/components/LoadingIndicator";
import PendingSuggestion from "@/components/PendingMessage";
import PinFileMessagePreviewer from "@/components/PinFileMessagePreviewer";
import PinOverlay from "@/components/PinOverlay";
import SitewalkTaskSuggestionMessage from "@/components/SitewalkTaskSuggestionMessage";
import Task from "@/components/Task";
import TaskInChat from "@/components/TaskInChat";
import TaskSuggestion from "@/components/TaskSuggestion";
import { useToast } from "@/components/ToastProvider";
import TranslatedTextMessage from "@/components/TranslatedTextMessage";
import {
  Accordion,
  AccordionContent,
  AccordionIcon,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { ChevronDownIcon, ChevronUpIcon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { getSelectedLanguageCode } from "@/constants/Languages";
import { JIRA_COMPLETION_IMAGE_NAME } from "@/constants/token";
import useGetAppVersions from "@/hooks/react-query/useAppVersionCheck";
import {
  channelTasksKeys,
  useChannelTasks,
  useLinkTaskToChannel,
} from "@/hooks/react-query/useChannelTasks";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { useGetJiraCustomField } from "@/hooks/react-query/useGetJiraCustomField";
import useGetProjects from "@/hooks/react-query/useGetProjects";
import { buildRequiredCloudflareImageUrls } from "@/utils/cloudflareImages";
import { getFeatureFlag } from "@/utils/featureFlagStorage";
import { getViewUrlCached } from "@/utils/viewUrlCache";
// ==================== MIGRATION IMPORT START ====================
// TODO: Remove this import after full migration to backend channel tasks API
import {
  GET_TASKS_BY_JQL_KEY,
  useGetTaskByJQL,
} from "@/hooks/react-query/useGetTaskByJQL";
// ==================== MIGRATION IMPORT END ======================
import { useCreatePin } from "@/hooks/react-query/usePinQuery";
import useDraftMessages from "@/hooks/useDraftMessages";
import useGetUsers from "@/hooks/useGetUsers";
import useTaskCompletionHelpers from "@/hooks/useTaskCompletionHelpers";
import type { SendableMessage } from "@/local_packages/chat/lib/__definition";
import type { FileMessage } from "@/local_packages/chat/message";
import { PushNotificationDeliveryOption } from "@/local_packages/chat/message";
import { SCROLL_DELAY_MS } from "@/local_packages/uikit-react-native/src/constants";
import { isAudioFile } from "@/local_packages/uikit-utils/src/shared/file";
import { authState } from "@/recoil/authAtom";
import { chatState } from "@/recoil/chatState";
import { languageState } from "@/recoil/languageAtom";
import { mediaJobUpdatesState } from "@/recoil/mediaJobUpdatesState";
import { messageState } from "@/recoil/messageState";
import { projectState } from "@/recoil/projectState";
import { tempAtom } from "@/recoil/tempState";
import type { SelectedMediaItem } from "@/types/media";
import { getChannelByChannelUrl, jsonParseWithFallback } from "@/utils";
import {
  deleteChannelMediaJob,
  getChannelMediaJob,
  markChannelMediaJobFailed,
  markChannelMediaJobProcessing,
  purgeOldChannelMediaJobs,
  saveChannelMediaJob,
} from "@/utils/channelMediaJobStorage";
import { getTranslation } from "@/utils/translationStorage";
import { EvilIcons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import type { GroupChannelExternalControlRef } from "@sendbird/uikit-react-native";
import {
  createGroupChannelFragment,
  FileViewer,
  ReactionAddons,
  usePlatformService,
  useSendbirdChat,
} from "@sendbird/uikit-react-native";
import { VideoThumbnail } from "@sendbird/uikit-react-native-foundation";
import type {
  SendbirdFileMessage,
  SendbirdUserMessage,
} from "@sendbird/uikit-utils";
import {
  getFileType,
  getMessageType,
  isVoiceMessage,
} from "@sendbird/uikit-utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CameraCapturedPicture } from "expo-camera";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BackHandler,
  Modal,
  Platform,
  Image as RNImage,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth0 } from "react-native-auth0";
import ReactNativeBlobUtil from "react-native-blob-util";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { runOnJS } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilState, useRecoilValue } from "recoil";

// Component to handle voice file playback
// Note: We rely on WebSocket updates to provide the S3 URL
// If URL is not available, we can't fetch it manually (backend doesn't support it)
// So we only render if we have a valid URL or URI
const VoiceFilePlayer = ({
  voiceFile,
}: {
  voiceFile: {
    url?: string;
    uri?: string;
    object_key?: string;
    durationMillis?: number;
  };
}) => {
  // Prioritize S3 URL over local URI
  // If we only have object_key but no URL, we can't play it (need to wait for WebSocket)
  const audioUrl = voiceFile.url || voiceFile.uri;

  if (!audioUrl) {
    // If we have object_key but no URL/URI, the WebSocket update hasn't arrived yet
    // We could show a loading state, but for now just don't render
    return null;
  }

  return (
    <View className="mt-2">
      <Box className="h-[1px] bg-[#00000020] my-1" />
      <AudioPlayer audioUrl={audioUrl} />
    </View>
  );
};

// Extend SendbirdMessage type to include translations
interface MessageWithTranslations {
  translations?: Record<string, string>;
  customType?: string;
  message: string;
  data?: string;
}

interface LocalFileLike {
  uri: string;
  name?: string;
  type?: string;
  size?: number;
}

const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-4-5-20250929";

// Dynamic aspect ratio image component
const DEFAULT_ASPECT_RATIO = 1;
const MIN_ASPECT_RATIO = 0.71; // 1:1.4 (tall)
const MAX_ASPECT_RATIO = 2; // 2:1 (wide)
const CLOUDFLARE_RETRY_OVERLAY_COLOR = "rgba(0, 0, 0, 0.2)";

// Global cache for aspect ratios to prevent flicker on re-renders
const aspectRatioCache: Record<string, number> = {};
const dynamicImageStyles = StyleSheet.create({
  retryOverlayContainer: {
    width: "100%",
  },
  retryOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: CLOUDFLARE_RETRY_OVERLAY_COLOR,
  },
});

const getAspectRatioFromCache = (uri: string): number | undefined => {
  return aspectRatioCache[uri];
};

const setAspectRatioInCache = (uri: string, ratio: number): void => {
  aspectRatioCache[uri] = ratio;
};

// Cache aspect ratio by object_key (S3 key) for consistency between local and S3 URLs
const setAspectRatioByObjectKey = (objectKey: string, ratio: number): void => {
  if (objectKey) {
    aspectRatioCache[`object_key:${objectKey}`] = ratio;
  }
};
const getAspectRatioByObjectKey = (objectKey: string): number | undefined => {
  if (objectKey) {
    return aspectRatioCache[`object_key:${objectKey}`];
  }
  return undefined;
};

const DynamicImage = ({
  uri,
  objectKey,
  sourceType = "photo",
  onUrlRefreshed,
  enableRetryWithoutObjectKey = false,
  style,
  ...props
}: {
  uri: string;
  objectKey?: string;
  sourceType?: "photo" | "media";
  onUrlRefreshed?: (response: { url: string; thumbnail_url?: string }) => void;
  enableRetryWithoutObjectKey?: boolean;
  style?: any;
  [key: string]: any;
}) => {
  // Try to get aspect ratio from object_key cache first (for consistency with upload preview)
  const cachedByObjectKey = objectKey
    ? getAspectRatioByObjectKey(objectKey)
    : undefined;
  const cachedByUri = getAspectRatioFromCache(uri);

  const [aspectRatio, setAspectRatio] = useState<number>(
    cachedByObjectKey ?? cachedByUri ?? DEFAULT_ASPECT_RATIO,
  );
  const [currentUri, setCurrentUri] = useState(uri);
  const hasRetried = useRef(false);
  const [isRetryingCloudflareImage, setIsRetryingCloudflareImage] =
    useState(false);
  const cloudflareRetryTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const cloudflareRetryCount = useRef(0);
  const MAX_CLOUDFLARE_RETRY_COUNT = 3;

  useEffect(() => {
    setCurrentUri(uri);
    hasRetried.current = false;
    cloudflareRetryCount.current = 0;
    setIsRetryingCloudflareImage(false);
    if (cloudflareRetryTimer.current) {
      clearTimeout(cloudflareRetryTimer.current);
      cloudflareRetryTimer.current = null;
    }
  }, [uri]);

  useEffect(() => {
    return () => {
      if (cloudflareRetryTimer.current) {
        clearTimeout(cloudflareRetryTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    const targetUri = currentUri;
    if (!targetUri) return;

    // If we have a cached value from object_key, use it (most reliable for upload->uploaded transition)
    if (objectKey) {
      const cachedByKey = getAspectRatioByObjectKey(objectKey);
      if (cachedByKey) {
        setAspectRatio(cachedByKey);
        return;
      }
    }
    // Skip if already cached by URI
    const cached = getAspectRatioFromCache(targetUri);
    if (cached) {
      setAspectRatio(cached);
      return;
    }

    RNImage.getSize(
      targetUri,
      (width, height) => {
        if (width > 0 && height > 0) {
          const ratio = Math.min(
            Math.max(width / height, MIN_ASPECT_RATIO),
            MAX_ASPECT_RATIO,
          );
          setAspectRatioInCache(targetUri, ratio);
          if (objectKey) {
            setAspectRatioByObjectKey(objectKey, ratio);
          }
          setAspectRatio(ratio);
        }
      },
      () => {
        setAspectRatio(DEFAULT_ASPECT_RATIO);
      },
    );
  }, [currentUri, objectKey]);

  const handleError = () => {
    if (objectKey && !hasRetried.current) {
      hasRetried.current = true;

      getViewUrlCached(objectKey, sourceType)
        .then((response) => {
          const newUri = response.thumbnail_url || response.url;
          if (newUri) {
            setCurrentUri(newUri);
            onUrlRefreshed?.(response);
          }
        })
        .catch((error) => {
          Logger.error(
            `[DynamicImage] Failed to refresh presigned URL for ${objectKey}`,
            error,
          );
        });
      return;
    }

    if (
      !objectKey &&
      enableRetryWithoutObjectKey &&
      cloudflareRetryCount.current < MAX_CLOUDFLARE_RETRY_COUNT
    ) {
      cloudflareRetryCount.current += 1;
      const delayMs = cloudflareRetryCount.current * 1000;
      setIsRetryingCloudflareImage(true);

      if (cloudflareRetryTimer.current) {
        clearTimeout(cloudflareRetryTimer.current);
      }

      cloudflareRetryTimer.current = setTimeout(() => {
        const separator = uri.includes("?") ? "&" : "?";
        const retryBuster = `cf_retry=${Date.now()}_${cloudflareRetryCount.current}`;
        setCurrentUri(`${uri}${separator}${retryBuster}`);
      }, delayMs);
      return;
    }

    setIsRetryingCloudflareImage(false);
  };

  return (
    <View style={dynamicImageStyles.retryOverlayContainer}>
      <Image
        source={{ uri: currentUri }}
        style={[{ width: "100%", aspectRatio }, style]}
        onLoadEnd={() => {
          setIsRetryingCloudflareImage(false);
        }}
        onError={handleError}
        {...props}
      />
      {isRetryingCloudflareImage && (
        <View style={dynamicImageStyles.retryOverlay} pointerEvents="none">
          <LoadingIndicator hideOverlay size={28} mode="light" />
        </View>
      )}
    </View>
  );
};

// Processing image thumbnail with dynamic aspect ratio and loading overlay
interface ProcessingImageThumbnailProps {
  fileUri: string;
  objectKey?: string;
  shouldShowLoading: boolean;
  isVideoProcessing: boolean;
}

const ProcessingImageThumbnail = ({
  fileUri,
  objectKey,
  shouldShowLoading,
  isVideoProcessing,
}: ProcessingImageThumbnailProps) => {
  // Try to get aspect ratio from object_key cache first
  const cachedByObjectKey = objectKey
    ? getAspectRatioByObjectKey(objectKey)
    : undefined;
  const cachedByUri = getAspectRatioFromCache(fileUri);

  const [aspectRatio, setAspectRatio] = useState<number>(
    cachedByObjectKey ?? cachedByUri ?? DEFAULT_ASPECT_RATIO,
  );

  useEffect(() => {
    if (!fileUri) return;

    // Skip if already cached by object_key
    if (objectKey) {
      const cachedByKey = getAspectRatioByObjectKey(objectKey);
      if (cachedByKey) {
        setAspectRatio(cachedByKey);
        return;
      }
    }
    const cached = getAspectRatioFromCache(fileUri);
    if (cached) {
      setAspectRatio(cached);
      // Also cache by object_key if available
      if (objectKey) {
        setAspectRatioByObjectKey(objectKey, cached);
      }
      return;
    }

    RNImage.getSize(
      fileUri,
      (width, height) => {
        if (width > 0 && height > 0) {
          const ratio = Math.min(
            Math.max(width / height, MIN_ASPECT_RATIO),
            MAX_ASPECT_RATIO,
          );
          setAspectRatioInCache(fileUri, ratio);
          if (objectKey) {
            setAspectRatioByObjectKey(objectKey, ratio);
          }
          setAspectRatio(ratio);
        }
      },
      () => {
        setAspectRatio(DEFAULT_ASPECT_RATIO);
      },
    );
  }, [fileUri, objectKey]);

  return (
    <View
      style={{
        width: "100%",
        aspectRatio,
        borderRadius: 12,
        overflow: "hidden",
      }}
    >
      <Image
        source={{ uri: fileUri }}
        style={{ width: "100%", height: "100%" }}
        resizeMode="cover"
      />

      {/* Loading Overlay */}
      {shouldShowLoading && (
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.3)",
            justifyContent: "center",
            alignItems: "center",
          }}
          pointerEvents="none"
        >
          <View
            style={{
              width: isVideoProcessing ? 48 : 36,
              height: isVideoProcessing ? 48 : 36,
              borderRadius: 1000,
              backgroundColor: "#FFFFFF",
              justifyContent: "center",
              alignItems: "center",
              elevation: 11,
            }}
          >
            <LoadingIndicator
              hideOverlay={true}
              size={isVideoProcessing ? 40 : 30}
              mode="light"
            />
          </View>
        </View>
      )}
    </View>
  );
};

const GroupChannelFragment = createGroupChannelFragment({
  Header: CustomGroupChannelHeader,
});

export default function Index() {
  const { t } = useTranslation("errors");
  const { t: tProject } = useTranslation("project");
  const { t: tChat } = useTranslation("chat");
  const { channel, channelUrl, id, startingPoint } = getChannelByChannelUrl();
  const isChannelScreenFocused = useIsFocused();
  const [, setMessage] = useRecoilState(messageState);
  const [messagePhoto, setMessagePhoto] = useState<string>();
  const deleteMessageRef = useRef<any>(null);
  const [fileMessage, setFileMessage] = useState<SendbirdFileMessage | null>(
    null,
  );
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [galleryVideoUrls, setGalleryVideoUrls] = useState<string[]>([]);
  const [galleryPlaybackUrls, setGalleryPlaybackUrls] = useState<
    Record<string, string>
  >({});
  const galleryMessagesRef = useRef<Map<string, GalleryMediaItem[]>>(new Map());
  const processingGalleryRef = useRef<Map<string, GalleryMediaItem[]>>(
    new Map(),
  );
  const [pinFileMessage, setPinFileMessage] =
    useState<SendbirdFileMessage | null>();
  const processedSitewalkUUIDs = useRef<Record<string, boolean>>({});
  const [project, setProject] = useRecoilState(projectState);
  const { data: projectsData, refetch: refetchProjects } = useGetProjects();
  const { data: jiraCustomField } = useGetJiraCustomField(
    project?.jiraProjectId || "",
  );

  const { show: showToast } = useToast();
  const { users } = useGetUsers(project?.jiraProjectId || "");
  const { data: user } = useGetCurrentUser();
  const listUser = users?.filter((user) =>
    channel?.members.some(
      (member) => member?.userId === user?.sendbirdUser?.user_id,
    ),
  );
  const { data: channelTasksData } = useChannelTasks(channel?.url, {
    status: "incomplete",
  });
  const { mutateAsync: linkTask } = useLinkTaskToChannel();

  // ==================== MIGRATION CODE START ====================
  // TODO: Remove this entire migration block after full migration to backend channel tasks API
  // This code fetches tasks from Sendbird channel metadata (OLD approach)
  // and merges them with tasks from the backend API (NEW approach)

  // State to hold fetched metadata (since cachedMetaData may not have all keys loaded)
  const [fetchedMetadata, setFetchedMetadata] = useState<
    Record<string, string>
  >({});
  const [metadataChannelUrl, setMetadataChannelUrl] = useState<string | null>(
    null,
  );

  useEffect(() => {
    setFetchedMetadata({});
    setMetadataChannelUrl(channel?.url ?? null);
  }, [channel?.url]);

  // Fetch all metadata from channel on mount (OLD approach required explicit fetch)
  useEffect(() => {
    let isCancelled = false;

    const fetchMetadata = async () => {
      if (!channel?.url) return;
      const currentChannelUrl = channel.url;
      try {
        // Fetch all metadata keys - this ensures we have the task IDs
        const allMetadata = await channel.getAllMetaData();
        if (isCancelled || channel.url !== currentChannelUrl) {
          return;
        }
        setFetchedMetadata(allMetadata as Record<string, string>);
        setMetadataChannelUrl(currentChannelUrl);
      } catch (error) {
        Logger.error("[MIGRATION] Failed to fetch channel metadata:", error);
      }
    };

    fetchMetadata();

    return () => {
      isCancelled = true;
    };
  }, [channel?.url]);

  // Extract task IDs from Sendbird channel metadata (OLD storage method)
  // The old implementation stored task IDs under "taskSuggestionIds" key
  const METADATA_TASK_KEY = "taskSuggestionIds";

  const metadataTaskIds = useMemo(() => {
    if (!channel) return [];
    try {
      // Try fetched metadata first, then fall back to cachedMetaData
      const hasFetchedMetadataForChannel =
        metadataChannelUrl === channel.url &&
        Object.keys(fetchedMetadata).length > 0;
      const metadata = hasFetchedMetadataForChannel
        ? fetchedMetadata
        : (channel.cachedMetaData as Record<string, string> | undefined);

      if (!metadata?.[METADATA_TASK_KEY]) return [];
      const parsed = JSON.parse(metadata[METADATA_TASK_KEY]);
      return Array.isArray(parsed)
        ? parsed.filter(
            (id: unknown) => typeof id === "string" && id.length > 0,
          )
        : [];
    } catch (error) {
      Logger.error("[MIGRATION] Error parsing metadata task IDs:", error);
      return [];
    }
  }, [channel, fetchedMetadata, metadataChannelUrl]);

  // Build JQL query to fetch tasks by IDs from metadata (OLD approach)
  // This queries Jira directly using task IDs stored in Sendbird metadata
  const metadataTasksJql = useMemo(() => {
    if (metadataTaskIds.length === 0 || !project?.jiraProjectId) return "";
    // Query for incomplete tasks only (exclude Done status)
    return `project=${project.jiraProjectId} AND id IN (${metadataTaskIds.join(",")}) AND status != Done ORDER BY created DESC`;
  }, [metadataTaskIds, project?.jiraProjectId]);

  // Fetch tasks from Jira using JQL (OLD approach)
  const { data: metadataTasksData } = useGetTaskByJQL(
    metadataTasksJql,
    metadataTasksJql.length > 0, // Only enable if we have task IDs
  );

  // Convert OLD metadata-based tasks to ChannelTask format
  const metadataBasedTasks: ChannelTask[] = useMemo(() => {
    if (!metadataTasksData?.issues) return [];
    return metadataTasksData.issues.map((issue) => ({
      id: issue.id,
      summary: issue.fields?.summary || "",
      due_date: issue.fields?.duedate || null,
      created_at: issue.fields?.created || null,
      status: issue.fields?.status?.name,
      // Note: OLD tasks don't have taskLinkId since they weren't linked via API
      taskLinkId: undefined,
    }));
  }, [metadataTasksData?.issues]);
  // ==================== MIGRATION CODE END ======================

  // Convert NEW API-based tasks to ChannelTask format
  const apiBasedTasks: ChannelTask[] = useMemo(() => {
    if (!channelTasksData?.data) return [];
    return channelTasksData.data
      .filter((ct) => ct.task)
      .map((ct) => ({
        id: ct.task.id,
        summary: ct.task.summary,
        due_date: ct.task.due_date,
        created_at: ct.created_at,
        status: ct.task.status,
        taskLinkId: ct.id,
      }));
  }, [channelTasksData?.data]);

  // ==================== MIGRATION MERGE START ====================
  // TODO: After migration, simplify this to just use apiBasedTasks directly
  // Merge OLD (metadata) and NEW (API) tasks, deduplicating by task ID
  // NEW API tasks take precedence (they have taskLinkId for unlinking)
  const listTasks: ChannelTask[] = useMemo(() => {
    const taskMap = new Map<string, ChannelTask>();

    // Add OLD metadata-based tasks first
    for (const task of metadataBasedTasks) {
      taskMap.set(task.id, task);
    }

    // Add/override with NEW API-based tasks (these take precedence)
    for (const task of apiBasedTasks) {
      taskMap.set(task.id, task);
    }

    return Array.from(taskMap.values());
  }, [metadataBasedTasks, apiBasedTasks]);
  // ==================== MIGRATION MERGE END ======================
  const createPinMutation = useCreatePin();

  // State to trigger translation from bottom sheet (save messageId as string)
  const [messageToTranslate, setMessageToTranslate] = useState<string | null>(
    null,
  );
  // State to track messages that have translation and are currently displayed
  const [translatedMessages, setTranslatedMessages] = useState<Set<string>>(
    new Set(),
  );

  const handleTranslationStateChange = useCallback(
    (messageId: string, isTranslated: boolean) => {
      setTranslatedMessages((prev) => {
        const newSet = new Set(prev);
        if (isTranslated) {
          newSet.add(messageId);
        } else {
          newSet.delete(messageId);
        }
        return newSet;
      });
    },
    [],
  );

  const { messageLanguage, secondLanguage, voiceLanguage, inAppLanguage } =
    useRecoilValue(languageState);
  const [photo, setPhoto] = useState<SelectedMediaItem>();
  const [pin, setPin] = useState<Pin>();
  const [voiceFileUri, setVoiceFileUri] = useState<string | undefined>();
  const [voiceDurationMillis, setVoiceDurationMillis] = useState<
    number | undefined
  >();
  const [, setChannel] = useRecoilState(chatState);
  const [temp, setTemp] = useRecoilState(tempAtom);

  // Draft messages hook
  const { loadDraft, handleInputTextChange, clearDraft } = useDraftMessages({
    channelUrl: channelUrl || "",
  });

  // Load initial draft on mount (memoized to avoid re-computation)
  const initialDraft = useMemo(() => {
    // Only use draft if there's no task summary (task summary takes priority)
    if (temp.task?.summary) return "";
    return loadDraft() || "";
  }, [channelUrl, temp.task?.summary, loadDraft]); // Re-compute when channel or task changes

  const [isCompressingVideo, setIsCompressingVideo] = useState(false);
  const [isBlockingSitewalkCompression, setIsBlockingSitewalkCompression] =
    useState(false);
  const [isProcessingAudio, setIsProcessingAudio] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isLoadingFromPhotoLibrary, setIsLoadingFromPhotoLibrary] =
    useState(false);
  const [pendingTaskSuggestionMessageId, setPendingTaskSuggestionMessageId] =
    useState<number | null>(null);
  const processedClientMediaJobs = useRef<Record<string, boolean>>({});
  const pendingClientMediaJobs = useRef<
    Record<
      string,
      | {
          kind: "video_uuid";
          file: LocalFileLike;
          projectId?: number;
          galleryId?: string;
        }
      | {
          kind: "sitewalk_uuid";
          file: LocalFileLike;
          projectId?: number;
        }
      | {
          kind: "image_s3";
          imageUri: string;
          messageText?: string;
          galleryId?: string;
        }
      | {
          kind: "audio_transcript";
          file: LocalFileLike;
        }
      | {
          kind: "pin_upload";
          imageUri: string;
          pin: Pin;
          messageText?: string;
        }
    >
  >({});
  // Map to track pending media jobs waiting for WebSocket URL response
  // Key: clientMediaJobId, Value: { messageId, jobKind, uploadResponse, currentMessageData?, objectKey? }
  const pendingWebSocketMediaJobs = useRef<
    Record<
      string,
      {
        messageId: number;
        jobKind: "video_uuid" | "sitewalk_uuid" | "image_s3" | "pin_upload";
        uploadResponse?: any; // Store upload response if needed
        currentMessageData?: Record<string, unknown>; // Store current message data for merging
        objectKey?: string; // Store object_key for matching with WebSocket updates
        messageText?: string; // Store message text for task suggestion after image upload
      }
    >
  >({});
  // Track messages that have been checked for URL expiry to avoid duplicate checks
  const urlCheckedMessages = useRef<Set<number>>(new Set());
  // Serial queue for Sendbird updateUserMessage to avoid rate limiting (3 req/s)
  const updateQueue = useRef<Promise<void>>(Promise.resolve());
  // Keep a ref to channel so deferred callbacks always read the latest value
  const channelRef = useRef(channel);
  channelRef.current = channel;
  const enqueueMessageUpdate = useCallback(
    (messageId: number, data: string): Promise<void> => {
      const task = updateQueue.current
        .then(
          () => new Promise<void>((r) => setTimeout(r, 500)), // 500ms gap between updates
        )
        .then(() => {
          const ch = channelRef.current;
          if (!ch) return;
          return ch
            .updateUserMessage(messageId, { data })
            .then(() => undefined);
        });
      updateQueue.current = task.catch(() => undefined); // keep queue alive on error
      return task;
    },
    [],
  );

  const createClientMediaJobId = (): string =>
    `${Date.now()}_${Math.random().toString(16).slice(2)}`;

  const mergeMessageData = (
    data: string | undefined,
    patch: Record<string, unknown>,
  ): string => {
    const base = jsonParseWithFallback(data ?? "", {}) as Record<
      string,
      unknown
    >;
    return JSON.stringify({ ...base, ...patch });
  };

  // Check if URL has expired (48 hours) and refresh if needed
  const checkAndRefreshUrl = async (
    message: SendbirdUserMessage,
    sourceType: "photo" | "media",
  ): Promise<void> => {
    if (!channel) return;

    // Avoid checking the same message multiple times
    if (urlCheckedMessages.current.has(message.messageId)) {
      return;
    }
    urlCheckedMessages.current.add(message.messageId);

    const data = jsonParseWithFallback(message.data, {}) as Record<
      string,
      unknown
    >;
    const objectKey = (data.object_key || data.s3ObjectKey) as
      | string
      | undefined;

    if (!objectKey) return;

    // Check if URL has expired (presigned URLs expire after 48 hours)
    // Use url_created_at if available, otherwise fall back to message creation time
    const urlCreatedAt = data.url_created_at as string | undefined;
    const createdAt = urlCreatedAt
      ? new Date(urlCreatedAt).getTime()
      : message.createdAt;
    const now = Date.now();
    const expiryMs = 48 * 60 * 60 * 1000; // 48 hours
    const isExpired = now - createdAt >= expiryMs;

    if (isExpired) {
      try {
        // Call API to get new URL
        const response = await getViewUrlCached(objectKey, sourceType);
        // Merge with existing data to preserve all fields (pin, file, transcript, task, etc.)
        const updatedData: Record<string, unknown> = {
          ...data, // Preserve all existing data including pin, file, transcript, etc.
          url_created_at: new Date().toISOString(),
        };

        if (sourceType === "photo") {
          // For image: update photo_url and thumbnail_url (preserve pin and other fields)
          if (response.url) updatedData.photo_url = response.url;
          if (response.thumbnail_url)
            updatedData.thumbnail_url = response.thumbnail_url;
        } else {
          // For video: update photo_url and thumbnail_url (preserve pin and other fields)
          if (response.url) updatedData.photo_url = response.url;
          if (response.thumbnail_url)
            updatedData.thumbnail_url = response.thumbnail_url;
        }

        // Only the message sender can update the message metadata
        const isSender = (message as SendableMessage).sender?.userId === userId;
        if (isSender) {
          await enqueueMessageUpdate(
            message.messageId,
            JSON.stringify(updatedData),
          );
        }

        Logger.log(
          `[Channel] Refreshed expired URL for ${sourceType}:`,
          objectKey,
        );
      } catch (error) {
        Logger.error(
          `[Channel] Failed to refresh expired URL for ${sourceType}:`,
          error,
        );
        // Remove from checked set on error so we can retry
        urlCheckedMessages.current.delete(message.messageId);
      }
    }
  };

  useEffect(() => {
    purgeOldChannelMediaJobs(Date.now());
  }, []);
  const auth = useRecoilValue(authState);
  const { user: auth0User } = useAuth0();
  const { currentUser, groupChannelFragmentOptions } = useSendbirdChat();
  const { mediaService } = usePlatformService();
  const userId = currentUser?.userId || auth0User?.userName;
  const { data: appVersions, isLoading: isLoadingAppVersions } =
    useGetAppVersions();
  const insets = useSafeAreaInsets();

  const queryClient = useQueryClient();
  const [mediaJobUpdates, setMediaJobUpdates] =
    useRecoilState(mediaJobUpdatesState);

  // Restore pendingWebSocketMediaJobs from messages when channel mounts
  // This handles the case where user left channel while waiting for WebSocket URL
  useEffect(() => {
    if (!channel) return;

    // Scan recent messages to restore pending jobs
    const restorePendingJobs = async () => {
      try {
        // Get recent messages (last 50 messages should be enough)
        const messages = await channel.getMessagesByTimestamp(Date.now(), {
          prevResultSize: 50,
          nextResultSize: 0,
        });

        for (const message of messages) {
          if (!message.isUserMessage()) continue;

          const userMessage = message as SendbirdUserMessage;
          const customType = userMessage.customType;

          // Only process messages that are still waiting for WebSocket URL
          if (
            customType !== "client_media_processing_image" &&
            customType !== "client_media_processing_video"
          ) {
            continue;
          }

          const data = jsonParseWithFallback(userMessage.data, {}) as Record<
            string,
            unknown
          >;
          const clientMediaJobId = data.clientMediaJobId as string | undefined;

          if (!clientMediaJobId) continue;

          // Check if this job is already in pendingWebSocketMediaJobs
          if (pendingWebSocketMediaJobs.current[clientMediaJobId]) {
            continue;
          }

          // Try to get persisted job to restore uploadResponse
          const persistedJob = getChannelMediaJob(clientMediaJobId);

          // Determine jobKind from customType or persisted job
          let jobKind:
            | "video_uuid"
            | "sitewalk_uuid"
            | "image_s3"
            | "pin_upload"
            | undefined;
          if (customType === "client_media_processing_video") {
            // Check persisted job to determine if it's sitewalk or regular video
            if (persistedJob?.kind === "sitewalk_uuid") {
              jobKind = "sitewalk_uuid";
            } else {
              jobKind = "video_uuid";
            }
          } else if (customType === "client_media_processing_image") {
            // Check persisted job to determine if it's pin_upload or regular image_s3
            if (persistedJob?.kind === "pin_upload") {
              jobKind = "pin_upload";
            } else {
              jobKind = "image_s3";
            }
          }

          if (!jobKind) continue;

          // Restore uploadResponse from persisted job if available
          let uploadResponse: any = undefined;
          if (persistedJob) {
            if (jobKind === "video_uuid" || jobKind === "sitewalk_uuid") {
              // For video, get object_key and video_uuid from message data
              uploadResponse = {
                object_key: (data.object_key || data.s3ObjectKey) as
                  | string
                  | undefined,
                video_uuid: (data.videoUUID || data.video_uuid) as
                  | string
                  | undefined,
              };
            } else if (jobKind === "image_s3" || jobKind === "pin_upload") {
              // For image or pin_upload, object_key might be in message data
              uploadResponse = {
                object_key: (data.object_key || data.s3ObjectKey) as
                  | string
                  | undefined,
              };
              // For pin_upload, also preserve pin data from message
              if (jobKind === "pin_upload" && data.pin) {
                uploadResponse.pin = data.pin;
              }
            }
          }

          // Get objectKey from message data or persisted job
          const objectKey = (data.object_key || data.s3ObjectKey) as
            | string
            | undefined;

          // Check if message already has URLs (already processed)
          const hasPhotoUrl = data.photo_url || data.thumbnail_url;
          if (hasPhotoUrl) {
            // Message already has URLs, don't restore
            Logger.log(
              "[Channel] Skipping restore - message already has URLs:",
              clientMediaJobId,
            );
            continue;
          }

          // Check if WebSocket already sent URL (check mediaJobUpdates)
          if (objectKey && mediaJobUpdates[objectKey]) {
            // URL already available in store, trigger update immediately
            const update = mediaJobUpdates[objectKey];
            const photoUrl = update.photoUrl;
            const thumbnailUrl = update.thumbnailUrl;
            const bucketId = update.bucketId;
            const thumbnailKey = update.thumbnailKey;
            const thumbnailBucketId = update.thumbnailBucketId;
            if (
              (jobKind === "image_s3" || jobKind === "pin_upload") &&
              (photoUrl || thumbnailUrl)
            ) {
              // For pin_upload, preserve pin data from message
              const baseData = jobKind === "pin_upload" ? data : {};
              const imageS3Data: {
                object_key?: string;
                photo_url?: string;
                thumbnail_url?: string;
                url_created_at?: string;
                pin?: unknown;
                bucket_id?: string;
                thumbnail_key?: string;
                thumbnail_bucket_id?: string;
                galleryId?: string;
                [key: string]: unknown;
              } = { ...baseData };
              if (objectKey) imageS3Data.object_key = objectKey;
              if (photoUrl) imageS3Data.photo_url = photoUrl;
              if (thumbnailUrl) imageS3Data.thumbnail_url = thumbnailUrl;
              if (data.pin) imageS3Data.pin = data.pin;
              if (bucketId) imageS3Data.bucket_id = bucketId;
              if (thumbnailKey) imageS3Data.thumbnail_key = thumbnailKey;
              if (thumbnailBucketId)
                imageS3Data.thumbnail_bucket_id = thumbnailBucketId;
              if (data.galleryId)
                imageS3Data.galleryId = data.galleryId as string;
              imageS3Data.url_created_at = new Date().toISOString();

              // Check if this is a task message - preserve customType for tasks
              const isTaskMessage = !!data.task;
              const targetCustomType = isTaskMessage
                ? "task"
                : "image_uploaded";

              void channel
                .updateUserMessage(userMessage.messageId, {
                  customType: targetCustomType,
                  data: JSON.stringify(imageS3Data),
                })
                .then(() => {
                  Logger.log(
                    `[Channel/Restore] Updated ${isTaskMessage ? "task" : "image"} message with URL from store:`,
                    imageS3Data,
                  );
                  // Clean up
                  delete pendingWebSocketMediaJobs.current[clientMediaJobId];
                  setMediaJobUpdates((prev) => {
                    const next = { ...prev };
                    delete next[objectKey];
                    return next;
                  });
                })
                .catch((error) => {
                  Logger.error(
                    `[Channel/Restore] Failed to update ${isTaskMessage ? "task" : "image"} message from store`,
                    error,
                  );
                  // Clean up even on error
                  delete pendingWebSocketMediaJobs.current[clientMediaJobId];
                  setMediaJobUpdates((prev) => {
                    const next = { ...prev };
                    delete next[objectKey];
                    return next;
                  });
                });
              continue; // Skip restoring since we're updating immediately
            } else if (
              (jobKind === "video_uuid" || jobKind === "sitewalk_uuid") &&
              (photoUrl || thumbnailUrl)
            ) {
              const videoUUID = (data.videoUUID || data.video_uuid) as
                | string
                | undefined;
              if (videoUUID) {
                const updatedData: Record<string, unknown> = {
                  ...data,
                  videoUUID,
                  url_created_at: new Date().toISOString(),
                };
                if (objectKey) updatedData.object_key = objectKey;
                if (photoUrl) updatedData.photo_url = photoUrl; // Full resolution video URL
                if (thumbnailUrl) updatedData.thumbnail_url = thumbnailUrl; // Thumbnail URL for display
                if (bucketId) updatedData.bucket_id = bucketId;
                if (thumbnailKey) updatedData.thumbnail_key = thumbnailKey;
                if (thumbnailBucketId)
                  updatedData.thumbnail_bucket_id = thumbnailBucketId;
                const customType =
                  jobKind === "video_uuid"
                    ? "video_uploaded"
                    : "sitewalk_has_uuid";

                void channel
                  .updateUserMessage(userMessage.messageId, {
                    customType,
                    data: JSON.stringify(updatedData),
                  })
                  .then(() => {
                    Logger.log(
                      "[Channel/Restore] Updated video message with UUID and URLs from store:",
                      videoUUID,
                      photoUrl,
                      thumbnailUrl,
                    );
                    // Clean up
                    delete pendingWebSocketMediaJobs.current[clientMediaJobId];
                    setMediaJobUpdates((prev) => {
                      const next = { ...prev };
                      delete next[objectKey];
                      return next;
                    });
                  })
                  .catch((error) => {
                    Logger.error(
                      "[Channel/Restore] Failed to update video message from store",
                      error,
                    );
                    // Clean up even on error
                    delete pendingWebSocketMediaJobs.current[clientMediaJobId];
                    setMediaJobUpdates((prev) => {
                      const next = { ...prev };
                      delete next[objectKey];
                      return next;
                    });
                  });
                continue; // Skip restoring since we're updating immediately
              }
            }
          }

          // Restore pending job from message data (URL not available yet)
          // For pin_upload, ensure pin data is preserved in currentMessageData
          const restoredData =
            jobKind === "pin_upload" && data.pin
              ? data // Message already has pin, use it
              : data; // For other jobs, use data as is

          pendingWebSocketMediaJobs.current[clientMediaJobId] = {
            messageId: userMessage.messageId,
            jobKind,
            currentMessageData: restoredData,
            objectKey,
            uploadResponse,
          };

          Logger.log(
            "[Channel] Restored pendingWebSocketMediaJob from message:",
            clientMediaJobId,
            jobKind,
            objectKey,
          );
        }
      } catch (error) {
        Logger.error(
          "[Channel] Failed to restore pendingWebSocketMediaJobs",
          error,
        );
      }
    };

    void restorePendingJobs();
  }, [channel, mediaJobUpdates, setMediaJobUpdates]);

  // When WebSocketProvider writes new update to store, this effect will:
  // - match with pendingWebSocketMediaJobs by object_key (entry key is object_key)
  // - update Sendbird message with URL / videoUUID
  useEffect(() => {
    if (!channel) return;
    const entries = Object.entries(mediaJobUpdates);
    if (entries.length === 0) return;

    void (async () => {
      for (const [objectKey, update] of entries) {
        // Entry key is object_key (from WebSocketProvider)
        // Find pendingJob by object_key (could be image or voice file)
        let pendingJob:
          | (typeof pendingWebSocketMediaJobs.current)[string]
          | undefined;
        let matchedClientMediaJobId: string | undefined;
        let isVoiceFileUpdate = false;

        // First, try to find job with matching objectKey (for images)
        for (const [id, job] of Object.entries(
          pendingWebSocketMediaJobs.current,
        )) {
          if (job.objectKey === objectKey) {
            pendingJob = job;
            matchedClientMediaJobId = id;
            break;
          }
        }

        // Get photoUrl from update for voice file matching
        const photoUrl = update.photoUrl;

        // If not found, check if this is a voice file update
        if (!pendingJob) {
          for (const [id, job] of Object.entries(
            pendingWebSocketMediaJobs.current,
          )) {
            const voiceFileObjectKey = (job as any)?.voiceFileObjectKey;
            if (voiceFileObjectKey === objectKey) {
              pendingJob = job;
              matchedClientMediaJobId = id;
              isVoiceFileUpdate = true;
              Logger.log(
                "[Channel/WebSocket] Matched voice file update:",
                objectKey,
                "for job:",
                id,
              );
              break;
            }
          }
        }

        // Also check if this objectKey matches any voice file in existing messages
        // (in case the voice file update comes after the image update and job was cleaned up)
        if (!pendingJob && photoUrl) {
          try {
            Logger.log(
              "[Channel/WebSocket] Checking existing messages for voice file with object_key:",
              objectKey,
            );
            // Try to find a message with this voice file object_key
            const recentMessages = await channel.getMessagesByTimestamp(
              Date.now(),
              { prevResultSize: 50, nextResultSize: 0 },
            );
            for (const msg of recentMessages) {
              if (!msg.isUserMessage()) continue;
              const msgData = jsonParseWithFallback(
                (msg as SendbirdUserMessage).data,
                {},
              ) as Record<string, unknown>;
              const voiceFile = msgData.voiceFile as any;
              if (
                voiceFile &&
                typeof voiceFile === "object" &&
                voiceFile.object_key === objectKey &&
                !voiceFile.url
              ) {
                Logger.log(
                  "[Channel/WebSocket] Found message with matching voice file object_key, updating URL:",
                  photoUrl,
                );
                // Found a message with this voice file that doesn't have a URL yet
                const updatedData = {
                  ...msgData,
                  voiceFile: {
                    ...voiceFile,
                    url: photoUrl,
                    object_key: objectKey,
                    durationMillis: voiceFile.durationMillis,
                    uri: voiceFile.uri, // Preserve original URI
                  },
                };
                await channel.updateUserMessage(msg.messageId, {
                  data: JSON.stringify(updatedData),
                });
                Logger.log(
                  "[Channel/WebSocket] Successfully updated voice file URL in existing message:",
                  updatedData.voiceFile,
                );
                // Clean up this update from store
                setMediaJobUpdates((prev) => {
                  const next = { ...prev };
                  delete next[objectKey];
                  return next;
                });
                continue; // Skip to next entry in outer loop
              }
            }
            Logger.log(
              "[Channel/WebSocket] No message found with matching voice file object_key:",
              objectKey,
            );
          } catch (error) {
            Logger.error(
              "[Channel/WebSocket] Error checking existing messages for voice file:",
              error,
            );
          }
        }

        if (!pendingJob || !matchedClientMediaJobId) {
          continue;
        }

        const {
          messageId,
          jobKind,
          currentMessageData,
          uploadResponse,
          messageText,
        } = pendingJob;
        const thumbnailUrl = update.thumbnailUrl;
        const bucketId = update.bucketId;
        const thumbnailKey = update.thumbnailKey;
        const thumbnailBucketId = update.thumbnailBucketId;

        // Handle voice file update separately (if this is a voice file WebSocket update)
        if (isVoiceFileUpdate && photoUrl) {
          try {
            // Use currentMessageData from pending job, or read from message if needed
            // Since we already have currentMessageData from when the job was created,
            // we can use it directly and just update the voice file URL
            const baseData = currentMessageData ?? {};
            const updatedData = {
              ...baseData,
              voiceFile: {
                ...((baseData.voiceFile as any) || {}),
                url: photoUrl,
                object_key: objectKey,
                // Preserve existing voice file data
                uri: (baseData.voiceFile as any)?.uri,
                durationMillis: (baseData.voiceFile as any)?.durationMillis,
              },
            };

            await channel.updateUserMessage(messageId, {
              data: JSON.stringify(updatedData),
            });

            Logger.log(
              "[Channel/WebSocket] Updated voice file URL in message:",
              photoUrl,
            );

            // Clean up this specific voice file update from store
            setMediaJobUpdates((prev) => {
              const next = { ...prev };
              delete next[objectKey];
              return next;
            });
          } catch (error) {
            Logger.error(
              "[Channel/WebSocket] Failed to update voice file URL",
              error,
            );
            // Clean up on error
            setMediaJobUpdates((prev) => {
              const next = { ...prev };
              delete next[objectKey];
              return next;
            });
          }
          continue; // Skip image processing for voice file updates
        }

        // Image job: receive image URLs from WebSocket and assign to message
        if (jobKind === "image_s3" || jobKind === "pin_upload") {
          // Update objectKey in pendingJob if available (for future matching)
          if (objectKey && matchedClientMediaJobId) {
            (
              pendingWebSocketMediaJobs.current[matchedClientMediaJobId] as any
            ).objectKey = objectKey;
          }

          // For pin_upload, currentMessageData already has pin data from job processing
          // So we can use it directly without reading message again
          // For image_s3, use currentMessageData as is
          const baseData = currentMessageData ?? {};

          const imageS3Data: {
            object_key?: string;
            photo_url?: string;
            thumbnail_url?: string;
            url_created_at?: string;
            pin?: unknown;
            bucket_id?: string;
            thumbnail_key?: string;
            thumbnail_bucket_id?: string;
            galleryId?: string;
            [key: string]: unknown;
          } = { ...baseData };
          if (objectKey) imageS3Data.object_key = objectKey;
          if (photoUrl) imageS3Data.photo_url = photoUrl;
          if (thumbnailUrl) imageS3Data.thumbnail_url = thumbnailUrl;
          if (bucketId) imageS3Data.bucket_id = bucketId;
          if (thumbnailKey) imageS3Data.thumbnail_key = thumbnailKey;
          if (thumbnailBucketId)
            imageS3Data.thumbnail_bucket_id = thumbnailBucketId;
          if (jobKind === "pin_upload") {
            imageS3Data.pin = currentMessageData?.pin;
          }
          if (currentMessageData?.galleryId)
            imageS3Data.galleryId = currentMessageData.galleryId as string;
          imageS3Data.url_created_at = new Date().toISOString(); // Track when URL was created (expires after 7 days)

          // Keep existing voice file data (voice file updates are handled separately above)
          if (currentMessageData?.voiceFile) {
            imageS3Data.voiceFile = currentMessageData.voiceFile;
          }

          // Check if this is a task message (has task data) - preserve customType for tasks
          const isTaskMessage = !!currentMessageData?.task;
          const targetCustomType = isTaskMessage ? "task" : "image_uploaded";

          void channel
            .updateUserMessage(messageId, {
              customType: targetCustomType,
              data: JSON.stringify(imageS3Data),
            })
            .then(() => {
              Logger.log(
                `[Channel/WebSocket] Updated ${isTaskMessage ? "task" : "image"} message with URL from store:`,
                imageS3Data,
              );
              // Clean up only after successful update
              delete pendingWebSocketMediaJobs.current[matchedClientMediaJobId];
              setMediaJobUpdates((prev) => {
                const next = { ...prev };
                delete next[objectKey];
                return next;
              });

              // Trigger task suggestion for photo caption (only if user added a caption)
              // Skip if this is already a task message or if message is just the default "📷 Sent a photo"
              if (isTaskMessage) {
                // Task messages don't need task suggestion - they're already tasks
                return;
              }

              const defaultPhotoLabel =
                tChat("labels.sentAPhoto") || "Sent a photo";
              const isDefaultMessage =
                !messageText ||
                messageText.trim() === "" ||
                messageText === `📷 ${defaultPhotoLabel}` ||
                messageText === "📷 Sent a photo" ||
                messageText.includes("Sent a photo");

              if (!isDefaultMessage) {
                const originalMessageInfo: Record<string, unknown> = {
                  message: messageText,
                  timestamp: Date.now(),
                  channelUrl,
                  // Include image URLs so TaskSuggestion can display the image
                  thumbnail_url: thumbnailUrl,
                  photo_url: photoUrl,
                };
                // Include pin data if present (for camera photos with pins)
                if (currentMessageData?.pin) {
                  originalMessageInfo.pin = currentMessageData.pin;
                }
                // Include voice file data if present (for camera photos with voice captions)
                const {
                  voiceFileUri: currentVoiceFileUri,
                  voiceDurationMillis: currentVoiceDurationMillis,
                } = extractTaskSuggestionVoiceMetadata(currentMessageData);
                if (currentVoiceFileUri) {
                  originalMessageInfo.voiceFileUri = currentVoiceFileUri;
                }
                if (typeof currentVoiceDurationMillis === "number") {
                  originalMessageInfo.voiceDurationMillis =
                    currentVoiceDurationMillis;
                }
                setTemp((prev) => ({
                  ...prev,
                  pendingTaskSuggestion: originalMessageInfo,
                }));
              }
            })
            .catch((error) => {
              Logger.error(
                "[Channel/WebSocket] Failed to update image message from store",
                error,
              );
              // Clean up even on error to prevent infinite retry
              delete pendingWebSocketMediaJobs.current[matchedClientMediaJobId];
              setMediaJobUpdates((prev) => {
                const next = { ...prev };
                delete next[objectKey];
                return next;
              });
            });

          // Continue to next entry (cleanup happens in promise callbacks)
          continue;
        }

        // Video job: receive URL from WebSocket (videoUUID already available from uploadResponse)
        if (jobKind === "video_uuid" || jobKind === "sitewalk_uuid") {
          // Update objectKey in pendingJob if available (for future matching)
          if (objectKey && matchedClientMediaJobId) {
            (
              pendingWebSocketMediaJobs.current[matchedClientMediaJobId] as any
            ).objectKey = objectKey;
          }

          // videoUUID is already available from uploadResponse when uploading
          const videoUUID = uploadResponse?.video_uuid as string | undefined;

          if (!videoUUID) {
            Logger.log(
              "[Channel/WebSocket] Video job missing videoUUID from uploadResponse",
              { uploadResponse },
            );
            return;
          }

          const baseData =
            currentMessageData ?? ({} as Record<string, unknown>);
          const fileData =
            uploadResponse?.file || (baseData as any).file || undefined;

          // Get photo_url and thumbnail_url from WebSocket update (same as image)
          const updatedData: Record<string, unknown> = {
            ...baseData,
            videoUUID,
            url_created_at: new Date().toISOString(), // Track when URL was created (expires after 7 days)
          };
          if (objectKey) updatedData.object_key = objectKey;
          if (photoUrl) updatedData.photo_url = photoUrl; // Full resolution video URL
          if (thumbnailUrl) updatedData.thumbnail_url = thumbnailUrl; // Thumbnail URL for display
          if (bucketId) updatedData.bucket_id = bucketId;
          if (thumbnailKey) updatedData.thumbnail_key = thumbnailKey;
          if (thumbnailBucketId)
            updatedData.thumbnail_bucket_id = thumbnailBucketId;
          if (fileData) {
            updatedData.file = fileData;
          }

          const customType =
            jobKind === "video_uuid" ? "video_uploaded" : "sitewalk_has_uuid";

          void channel
            .updateUserMessage(messageId, {
              customType,
              data: JSON.stringify(updatedData),
            })
            .then(() => {
              Logger.log(
                "[Channel/WebSocket] Updated video message with UUID from store:",
                videoUUID,
              );
              // Clean up only after successful update
              delete pendingWebSocketMediaJobs.current[matchedClientMediaJobId];
              setMediaJobUpdates((prev) => {
                const next = { ...prev };
                delete next[objectKey];
                return next;
              });
            })
            .catch((error) => {
              Logger.error(
                "[Channel/WebSocket] Failed to update video message from store",
                error,
              );
              // Clean up even on error to prevent infinite retry
              delete pendingWebSocketMediaJobs.current[matchedClientMediaJobId];
              setMediaJobUpdates((prev) => {
                const next = { ...prev };
                delete next[objectKey];
                return next;
              });
            });

          // Continue to next entry (cleanup happens in promise callbacks)
          continue;
        }
      }
    })();
  }, [channel, mediaJobUpdates, setMediaJobUpdates]);

  const {
    uploadAttachmentMutation,
    transitionTaskMutation,
    isUploadingAttachment,
    isTransitioningTask,
    image,
    setImage,
    focusedTask,
    setFocusedTask,
    resetState,
  } = useTaskCompletionHelpers();
  // hooks
  const { mutateAsync: createTaskMutation, isPending: isCreatingTask } =
    useMutation({
      mutationFn: createTask,
      // Note: Don't invalidate CHANNEL_TASKS_KEY here - it causes a race condition.
      // The linkTask mutation (called after task creation) handles invalidation
      // in its onSettled callback, after the optimistic update is applied.
      onError: (error) => {
        Logger.error("Failed to create task", error);
        showToast(t("channel.createTaskFailed"), 3000, "error");
      },
    });

  const { mutateAsync: updateTaskMutation } = useMutation({
    mutationFn: (task: { task: any; taskId: string }) =>
      updateTask(task.task, task.taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [GET_TASKS_BY_JQL_KEY] });
      if (channel?.url) {
        queryClient.invalidateQueries({
          queryKey: channelTasksKeys.byChannel(channel.url),
        });
      }
    },
    onError: (error) => {
      Logger.error("Failed to update task", error);
      showToast(t("channel.updateTaskFailed"), 3000, "error");
    },
  });

  const controlRef = useRef<GroupChannelExternalControlRef>(null);
  const hasScrolledToSearchMessageRef = useRef<boolean>(false);

  const searchItem = useMemo(() => {
    if (!startingPoint || !channel) return undefined;

    try {
      // Handle both date string format and timestamp number format
      let timestamp: number;

      if (typeof startingPoint === "string") {
        if (startingPoint.includes("-") || startingPoint.includes("T")) {
          // If the string doesn't have timezone info, append 'Z' to treat it as UTC
          const dateString =
            startingPoint.includes("Z") ||
            startingPoint.match(/[+-]\d{2}:\d{2}$/)
              ? startingPoint
              : startingPoint + "Z";
          timestamp = new Date(dateString).getTime();
        } else {
          timestamp = parseInt(startingPoint, 10);
        }
      } else {
        timestamp = Number(startingPoint);
      }

      if (isNaN(timestamp)) {
        return undefined;
      }

      const now = Date.now();
      const oneYearAgo = now - 365 * 24 * 60 * 60 * 1000;
      const oneYearFromNow = now + 365 * 24 * 60 * 60 * 1000;

      if (timestamp < oneYearAgo || timestamp > oneYearFromNow) {
        return undefined;
      }

      return { startingPoint: timestamp };
    } catch {
      return undefined;
    }
  }, [startingPoint, channel]);

  // Reset scroll flag when startingPoint changes (navigate from different search)
  useEffect(() => {
    hasScrolledToSearchMessageRef.current = false;
  }, [startingPoint]);

  const buildPrompt = (transcript: string, assignees: string[] = []) => {
    // Use provided date or current date
    const today = new Date().toISOString().split("T")[0] || "";

    // Format assignees list for the prompt
    const assigneesList =
      assignees.length > 0
        ? `Preferred assignees: ${assignees.join(", ")}`
        : "No specific assignee list provided - extract names mentioned in text";

    return `Analyze this text and convert it into actionable tasks. The text may be:
  1. Imperative commands (e.g., "Fix the bug", "Collect data", "Review the code")
  2. Personal reminders (e.g., "Remember to call John", "Check the report")
  3. Meeting transcripts with action items

  Return ONLY a JSON array with this structure:

  [
    {
      "summary": "Clear task description in imperative form",
      "assignee": "Person name or null if not specified",
      "duedate": "YYYY-MM-DD format or null if not mentioned",
      "priority": "high/medium/low based on urgency indicators"
    }
  ]

  Context:
  - Today's date: ${today}
  - ${assigneesList}

  Rules:
  - IMPORTANT: Always write the "summary" field in ENGLISH, regardless of the input text language
  - Convert imperative sentences into clear, actionable tasks
  - For commands starting with verbs (Fix, Collect, Review, etc.), create a task with that action
  - For reminder-style notes ("Remember to...", "Need to..."), convert to imperative tasks
  - Preserve the original intent and specificity of the command
  - If the text is a general statement or question without action, do NOT create a task
  - For assignees:
    * Extract any names mentioned in the text as assignees
    * Prefer names from the provided list when available
    * If no assignee is mentioned, leave as null
    * Use exact names as mentioned in the text
  - For due dates:
    * Convert relative dates based on today (${today})
    * "tomorrow" = ${addDays(today, 1)}
    * "next week" = ${addDays(today, 7)}
    * "end of week" = ${getEndOfWeek(today)}
    * "Monday" = next Monday from today
    * "today" = ${today}
  - Infer priority from context:
    * urgent/ASAP/critical = high
    * specific near-term dates or important keywords = medium
    * general tasks without urgency = low
  - Examples:
    * "Fix the login bug" → summary: "Fix the login bug", priority: medium
    * "Collect feedback from users by Friday" → summary: "Collect feedback from users", duedate: [next Friday], priority: medium
    * "Remember to review John's PR" → summary: "Review John's PR", assignee: null, priority: low
    * "Need to update documentation ASAP" → summary: "Update documentation", priority: high
    * "Kiểm tra báo cáo bán hàng" → summary: "Check sales report", priority: low
    * "修复登录错误" → summary: "Fix login error", priority: medium

  Text to analyze:
  ${transcript}`;
  };

  function parseClaudeResponse(claudeResponse: any) {
    try {
      // Validate response structure
      if (
        !claudeResponse ||
        !claudeResponse.content ||
        !Array.isArray(claudeResponse.content) ||
        claudeResponse.content.length === 0
      ) {
        console.error("Invalid Claude response structure:", claudeResponse);
        return [];
      }

      const textContent = claudeResponse.content[0].text;

      if (!textContent || typeof textContent !== "string") {
        console.error("Invalid text content in Claude response");
        return [];
      }

      const jsonMatch = textContent.match(/\[\s*{[\s\S]*?}\s*\]/);
      if (!jsonMatch) {
        console.error("No JSON array found in Claude response");
        return [];
      }

      const tasks = JSON.parse(jsonMatch[0]);

      // Validate that tasks is an array
      if (!Array.isArray(tasks)) {
        console.error("Parsed tasks is not an array");
        return [];
      }

      const FIELD_MAP = jiraCustomField as any;

      return tasks.map((task: any) => {
        const assignee = users?.find(
          (user: any) =>
            user.sendbirdUser?.user_id.toLowerCase() ===
            (task.assignee || "").toLowerCase(),
        );
        return {
          [FIELD_MAP.externalAssigneeUserId]: `external_assignee:${
            assignee ? assignee.id : null
          }`,
          [FIELD_MAP.externalUpdaterUserId]: `external_updater:${user?.user_uuid}`,
          [FIELD_MAP.externalReporterUserId]: `external_reporter:${user?.user_uuid}`,
          summary: task.summary || "",
          project: {
            id: project?.jiraProjectId,
          },
          issuetype: {
            id: FIELD_MAP.taskIssueType,
          },
          duedate: task.duedate || null,
        };
      });
    } catch (error) {
      console.error("Error parsing Claude response:", error);
      return [];
    }
  }

  function parseSitewalkTaskSuggestion(data: any) {
    try {
      const FIELD_MAP = jiraCustomField as any;
      const fileUuid = data?.file_uuid;

      const tasks: any[] = [];

      (data?.result || []).forEach((item: any) => {
        const summary = item.summary || "";
        const taskArray = Array.isArray(item.task) ? item.task : [];

        taskArray.forEach((task: any) => {
          const assignee = users?.find((user: any) =>
            task.assignees?.some(
              (assigneeId: string) =>
                user.sendbirdUser?.user_id.toLowerCase() ===
                assigneeId.toLowerCase(),
            ),
          );

          tasks.push({
            [FIELD_MAP.externalAssigneeUserId]: `external_assignee:${
              assignee ? assignee.id : user?.user_uuid
            }`,
            [FIELD_MAP.externalUpdaterUserId]: `external_updater:${user?.user_uuid}`,
            [FIELD_MAP.externalReporterUserId]: `external_reporter:${user?.user_uuid}`,
            summary: summary,
            project: {
              id: project?.jiraProjectId,
            },
            issuetype: {
              id: FIELD_MAP.taskIssueType,
            },
            duedate: task.duedate || null,
            videoUrl: task.video_url || null,
            fileUuid: fileUuid || null,
            videoTime: task.video_time || null,
            transcript: data.original_text || null,
            description: task.description || null,
            priority: task.priority || null,
            sourceExcerpt: task.source_excerpt || null,
            thumbnailUrl: task.thumbnail_url || null,
          });
        });
      });

      return { info: { transcript: data.original_text }, tasks: tasks };
    } catch (error) {
      console.error("Error parsing Sitewalk task suggestion:", error);
      return [];
    }
  }

  const addDays = (dateString: string, days: number) => {
    const date = new Date(dateString);
    date.setDate(date.getDate() + days);
    return date.toISOString().split("T")[0];
  };

  const getEndOfWeek = (dateString: string) => {
    const date = new Date(dateString);
    const dayOfWeek = date.getDay();
    const daysUntilFriday = 5 - dayOfWeek; // Friday is day 5
    date.setDate(date.getDate() + daysUntilFriday);
    return date.toISOString().split("T")[0];
  };

  const extractTaskSuggestionVoiceMetadata = (
    messageData?: Record<string, unknown>,
  ): {
    voiceFileUri?: string;
    voiceDurationMillis?: number;
  } => {
    if (!messageData) {
      return {};
    }

    let voiceFileUri: string | undefined;
    let voiceDurationMillis: number | undefined;

    if (typeof messageData.voiceFileUri === "string") {
      voiceFileUri = messageData.voiceFileUri;
    }
    if (typeof messageData.voiceDurationMillis === "number") {
      voiceDurationMillis = messageData.voiceDurationMillis;
    }

    if (messageData.voiceFile && typeof messageData.voiceFile === "object") {
      const voiceFile = messageData.voiceFile as Record<string, unknown>;
      if (!voiceFileUri) {
        if (typeof voiceFile.url === "string" && voiceFile.url.length > 0) {
          voiceFileUri = voiceFile.url;
        } else if (
          typeof voiceFile.uri === "string" &&
          voiceFile.uri.length > 0
        ) {
          voiceFileUri = voiceFile.uri;
        }
      }
      if (
        voiceDurationMillis === undefined &&
        typeof voiceFile.durationMillis === "number"
      ) {
        voiceDurationMillis = voiceFile.durationMillis;
      }
    }

    return {
      voiceFileUri,
      voiceDurationMillis,
    };
  };

  const queueTaskSuggestionFromImage = (
    messageText?: string,
    photoUrl?: string,
    thumbnailUrl?: string,
    pinData?: unknown,
    voiceFileUri?: string,
    voiceDurationMillis?: number,
  ): void => {
    const defaultPhotoLabel = tChat("labels.sentAPhoto") || "Sent a photo";
    const isDefaultMessage =
      !messageText ||
      messageText.trim() === "" ||
      messageText === `📷 ${defaultPhotoLabel}` ||
      messageText === "📷 Sent a photo" ||
      messageText.includes("Sent a photo");

    if (isDefaultMessage) {
      return;
    }

    const originalMessageInfo: Record<string, unknown> = {
      message: messageText,
      timestamp: Date.now(),
      channelUrl,
      thumbnail_url: thumbnailUrl,
      photo_url: photoUrl,
    };

    if (pinData) {
      originalMessageInfo.pin = pinData;
    }
    if (voiceFileUri) {
      originalMessageInfo.voiceFileUri = voiceFileUri;
    }
    if (typeof voiceDurationMillis === "number") {
      originalMessageInfo.voiceDurationMillis = voiceDurationMillis;
    }

    setTemp((prev) => ({
      ...prev,
      pendingTaskSuggestion: originalMessageInfo,
    }));
  };

  // Helper function to upload image to S3 (for images without pins)
  const uploadImageToS3 = async (
    imageUri: string,
    messageText?: string,
    galleryId?: string,
  ): Promise<{ object_key?: string; url?: string }> => {
    if (!project) {
      return {};
    }

    try {
      setIsUploadingImage(true);
      const uriWithoutQuery = imageUri.split("?")[0];
      const photoExtensions = uriWithoutQuery?.split(".").at(-1) || "jpg";
      const fileKey = `${new Date().getTime()}_${Math.random().toString(16).slice(2)}.${photoExtensions}`;

      const metaData: S3UploadMetadata = {
        message: messageText || "",
        createdby: user?.user_uuid || "",
      };
      if (galleryId) {
        metaData.galleryId = galleryId;
      }

      const s3Response = await uploadFileToS3({
        content: imageUri,
        fileName: fileKey,
        metaData,
        resourceType: "image",
        project: project.jiraProjectId,
      });

      const result: { object_key?: string; url?: string } = {};
      if (s3Response?.object_key) {
        result.object_key = s3Response.object_key;
      }

      return result;
    } catch (error) {
      Logger.error(
        "[Channel/uploadImageToS3] Failed to upload image to S3",
        error,
      );
      return {};
    } finally {
      setIsUploadingImage(false);
    }
  };

  const processClientMediaJobIfNeeded = async (
    message: SendbirdUserMessage,
  ): Promise<void> => {
    try {
      if (!channel) return;
      if (message.messageId === 0) return;
      if (!message.data) return;

      const parsed = jsonParseWithFallback(message.data, {}) as Record<
        string,
        unknown
      >;
      const clientMediaJobId = parsed.clientMediaJobId;
      if (typeof clientMediaJobId !== "string" || clientMediaJobId.length === 0)
        return;

      if (processedClientMediaJobs.current[clientMediaJobId]) {
        const objectKey = parsed.object_key as string | undefined;
        if (objectKey && !pendingWebSocketMediaJobs.current[clientMediaJobId]) {
          pendingWebSocketMediaJobs.current[clientMediaJobId] = {
            messageId: message.messageId,
            jobKind: "image_s3",
            uploadResponse: { object_key: objectKey },
            currentMessageData: parsed,
            objectKey,
          };
        }
        return;
      }
      const inMemoryJob = pendingClientMediaJobs.current[clientMediaJobId];
      const persistedJob = getChannelMediaJob(clientMediaJobId);
      const nowMs = Date.now();

      let job:
        | {
            kind: "video_uuid";
            file: LocalFileLike;
            projectId?: number;
            galleryId?: string;
          }
        | {
            kind: "sitewalk_uuid";
            file: LocalFileLike;
            projectId?: number;
          }
        | {
            kind: "image_s3";
            imageUri: string;
            messageText?: string;
            galleryId?: string;
          }
        | {
            kind: "pin_upload";
            imageUri: string;
            pin: Pin;
            messageText?: string;
          }
        | {
            kind: "audio_transcript";
            file: LocalFileLike;
          }
        | null = inMemoryJob ?? null;

      if (!job && persistedJob && persistedJob.channelUrl === channelUrl) {
        if (persistedJob.kind === "video_uuid") {
          job = {
            kind: "video_uuid",
            file: persistedJob.payload.file,
            projectId: persistedJob.payload.projectId,
            galleryId: persistedJob.payload.galleryId,
          };
        } else if (persistedJob.kind === "sitewalk_uuid") {
          job = {
            kind: "sitewalk_uuid",
            file: persistedJob.payload.file,
            projectId: persistedJob.payload.projectId,
          };
        } else if (persistedJob.kind === "image_s3") {
          job = {
            kind: "image_s3",
            imageUri: persistedJob.payload.imageUri,
            messageText: persistedJob.payload.messageText,
            galleryId: persistedJob.payload.galleryId,
          };
        } else if (persistedJob.kind === "pin_upload") {
          job = {
            kind: "pin_upload",
            imageUri: persistedJob.payload.imageUri,
            pin: persistedJob.payload.pin,
            messageText: persistedJob.payload.messageText,
          };
        } else if (persistedJob.kind === "audio_transcript") {
          job = {
            kind: "audio_transcript",
            file: persistedJob.payload.file,
          };
        }
      }

      if (!job) return;
      if (!markChannelMediaJobProcessing(clientMediaJobId, nowMs)) return;

      processedClientMediaJobs.current[clientMediaJobId] = true;

      if (job.kind === "video_uuid") {
        setIsCompressingVideo(true);
        try {
          const uploadResponse = await uploadVideoWithBlobUtil(
            job.file,
            auth.token,
            "normal",
            job.projectId,
          );

          const videoMergeData: Record<string, unknown> = {
            object_key: uploadResponse.object_key,
            s3ObjectKey: uploadResponse.object_key,
            videoUUID: uploadResponse.video_uuid,
            video_uuid: uploadResponse.video_uuid,
          };
          if (job.galleryId) {
            videoMergeData.galleryId = job.galleryId;
          }
          const mergedDataString = mergeMessageData(
            message.data,
            videoMergeData,
          );

          await channel.updateUserMessage(message.messageId, {
            // Keep the same customType so UI still shows as processing
            customType: "client_media_processing_video",
            data: mergedDataString,
          });

          // Store job info to wait for WebSocket URL response
          // Include file data and current message data for merging later
          const currentData = jsonParseWithFallback(
            mergedDataString,
            {},
          ) as Record<string, unknown>;
          pendingWebSocketMediaJobs.current[clientMediaJobId] = {
            messageId: message.messageId,
            jobKind: "video_uuid",
            uploadResponse: {
              ...uploadResponse,
              file: {
                uri: job.file.uri,
                name: job.file.name,
                type: job.file.type,
                size: job.file.size,
              },
            },
            currentMessageData: currentData,
            // Store object_key from upload response so we can immediately match WebSocket updates
            objectKey: uploadResponse.object_key as string | undefined,
          };
          Logger.log(
            "[Channel/processClientMediaJobIfNeeded] Video uploaded, waiting for WebSocket URL. clientMediaJobId:",
            clientMediaJobId,
            "videoUUID:",
            uploadResponse.video_uuid,
          );
          // Message will be fully updated when WebSocket sends the final URLs
        } catch (error) {
          Logger.error(
            "[Channel/processClientMediaJobIfNeeded] Failed to upload video",
            error,
          );
          await channel.updateUserMessage(message.messageId, {
            customType: "video_uploaded",
            data: "",
          });
          showToast(t("channel.videoUploadFailed"), 3000, "error");
          // Clean up pending job if exists
          delete pendingWebSocketMediaJobs.current[clientMediaJobId];
        } finally {
          setIsCompressingVideo(false);
          deleteChannelMediaJob(clientMediaJobId);
        }
      }

      if (job.kind === "sitewalk_uuid") {
        setIsCompressingVideo(true);
        try {
          const uploadResponse = await uploadVideoWithBlobUtil(
            job.file,
            auth.token,
            "sitewalk",
            job.projectId,
          );

          // Merge object_key + videoUUID into message data so we can restore mapping after remount
          const mergedDataString = mergeMessageData(message.data, {
            object_key: uploadResponse.object_key,
            s3ObjectKey: uploadResponse.object_key,
            videoUUID: uploadResponse.video_uuid,
            video_uuid: uploadResponse.video_uuid,
          });

          await channel.updateUserMessage(message.messageId, {
            // Keep the same processing customType so UI still shows as loading
            customType: "client_media_processing_video",
            data: mergedDataString,
          });

          // Store job info to wait for WebSocket URL response
          const currentData = jsonParseWithFallback(
            mergedDataString,
            {},
          ) as Record<string, unknown>;
          pendingWebSocketMediaJobs.current[clientMediaJobId] = {
            messageId: message.messageId,
            jobKind: "sitewalk_uuid",
            uploadResponse,
            currentMessageData: currentData,
            // Store object_key from upload response so we can immediately match WebSocket updates
            objectKey: uploadResponse.object_key as string | undefined,
          };
          Logger.log(
            "[Channel/processClientMediaJobIfNeeded] Sitewalk video uploaded, waiting for WebSocket URL. clientMediaJobId:",
            clientMediaJobId,
            "videoUUID:",
            uploadResponse.video_uuid,
          );
          // Message will be fully updated when WebSocket sends the final URLs
        } catch (error) {
          Logger.error(
            "[Channel/processClientMediaJobIfNeeded] Failed to upload sitewalk video",
            error,
          );
          await channel.updateUserMessage(message.messageId, {
            customType: "sitewalk_has_uuid",
            data: JSON.stringify({ _isSystemUpdate: true }),
          });
          showToast(t("channel.sitewalkVideoUploadFailed"), 3000, "error");
          // Clean up pending job if exists
          delete pendingWebSocketMediaJobs.current[clientMediaJobId];
        } finally {
          setIsCompressingVideo(false);
          deleteChannelMediaJob(clientMediaJobId);
        }
      }
      if (job.kind === "image_s3") {
        try {
          const isCloudflareSinglePhoto =
            parsed.storageProvider === "cloudflare";

          if (isCloudflareSinglePhoto) {
            if (!project) {
              throw new Error("Project is required for Cloudflare upload");
            }

            const uriWithoutQuery = job.imageUri.split("?")[0];
            const photoExtensions = uriWithoutQuery?.split(".").at(-1) || "jpg";
            const fileKey = `${new Date().getTime()}_${Math.random().toString(16).slice(2)}.${photoExtensions}`;

            const cloudflareResponse = await uploadImageToCloudflare({
              content: job.imageUri,
              fileName: fileKey,
              metaData: {
                message: job.messageText || "",
                createdby: user?.user_uuid || "",
                ...(job.galleryId ? { galleryId: job.galleryId } : {}),
              },
              resourceType: "image",
              project: project.jiraProjectId,
            });

            const { photoUrl, thumbnailUrl } = buildRequiredCloudflareImageUrls(
              cloudflareResponse.cf_image_id,
            );

            const currentData = jsonParseWithFallback(
              message.data,
              {},
            ) as Record<string, unknown>;
            const updatedData: Record<string, unknown> = {
              ...currentData,
              cf_image_id: cloudflareResponse.cf_image_id,
              photo_url: photoUrl,
              thumbnail_url: thumbnailUrl,
              storageProvider: "cloudflare",
              mediaSchemaVersion: 2,
              url_created_at: new Date().toISOString(),
            };

            await channel.updateUserMessage(message.messageId, {
              customType: "image_uploaded",
              data: JSON.stringify(updatedData),
            });

            const {
              voiceFileUri: suggestionVoiceFileUri,
              voiceDurationMillis: suggestionVoiceDurationMillis,
            } = extractTaskSuggestionVoiceMetadata(currentData);
            queueTaskSuggestionFromImage(
              message.message,
              photoUrl,
              thumbnailUrl,
              undefined,
              suggestionVoiceFileUri,
              suggestionVoiceDurationMillis,
            );
            return;
          }

          const imageS3Data = await uploadImageToS3(
            job.imageUri,
            job.messageText,
            job.galleryId,
          );

          if (Object.keys(imageS3Data).length > 0) {
            // Merge object_key into message data so we can restore mapping after remount
            const mergedDataString = mergeMessageData(message.data, {
              object_key: imageS3Data.object_key,
              s3ObjectKey: imageS3Data.object_key,
            });

            await channel.updateUserMessage(message.messageId, {
              // Keep the same customType so UI still shows as processing
              customType: "client_media_processing_image",
              data: mergedDataString,
            });

            const currentData = jsonParseWithFallback(
              mergedDataString,
              {},
            ) as Record<string, unknown>;

            // Store job info to wait for WebSocket URL response
            pendingWebSocketMediaJobs.current[clientMediaJobId] = {
              messageId: message.messageId,
              jobKind: "image_s3",
              uploadResponse: imageS3Data,
              currentMessageData: currentData,
              objectKey: imageS3Data.object_key, // Store object_key to match with WebSocket update
              messageText: message.message, // Store message text for task suggestion
            };
            Logger.log(
              "[Channel/processClientMediaJobIfNeeded] Image uploaded, waiting for WebSocket URL. clientMediaJobId:",
              clientMediaJobId,
            );
            // Message will be fully updated when WebSocket sends the final URLs
          } else {
            // Clear client-only marker to avoid reprocessing attempts
            await channel.updateUserMessage(message.messageId, {
              customType: "",
              data: JSON.stringify({ _isSystemUpdate: true }),
            });
          }
        } catch (error) {
          Logger.error(
            "[Channel/processClientMediaJobIfNeeded] Failed to upload image",
            error,
          );
          await channel.updateUserMessage(message.messageId, {
            customType: "",
            data: JSON.stringify({ _isSystemUpdate: true }),
          });
          showToast(t("channel.imageUploadFailed"), 3000, "error");
          // Clean up pending job if exists
          delete pendingWebSocketMediaJobs.current[clientMediaJobId];
        } finally {
          deleteChannelMediaJob(clientMediaJobId);
        }
      }

      if (job.kind === "pin_upload") {
        try {
          // Create pin first
          let pinResponse = null;
          if (job.pin.keyplan_id) {
            pinResponse = await createPinMutation.mutateAsync({
              coordinate: job.pin,
              taskId: job.pin.taskId || null,
              keyplanId: job.pin.keyplan_id,
            });
          }

          const updatedPin = {
            ...job.pin,
            id: pinResponse?.pin?.insertId,
          };

          const isCloudflareSinglePhoto =
            parsed.storageProvider === "cloudflare";

          // Upload image to storage with pinId
          const photoExtensions = job.imageUri.split(".").at(-1) || "jpg";
          // Add random suffix to prevent collision when multiple photos are uploaded within the same millisecond
          const fileKey = `${new Date().getTime()}_${Math.random().toString(16).slice(2)}.${photoExtensions}`;
          const pinId = pinResponse?.pin?.insertId?.toString();

          if (isCloudflareSinglePhoto) {
            if (!project) {
              throw new Error(
                "Project is required for Cloudflare pin image upload",
              );
            }

            const cloudflareResponse = await uploadImageToCloudflare({
              content: job.imageUri,
              pinId,
              fileName: fileKey,
              metaData: {
                message: job.messageText || "",
                createdby: user?.user_uuid || "",
              },
              resourceType: "pinImage",
              project: project.jiraProjectId,
            });

            const { photoUrl, thumbnailUrl } = buildRequiredCloudflareImageUrls(
              cloudflareResponse.cf_image_id,
            );

            const currentData = jsonParseWithFallback(
              message.data,
              {},
            ) as Record<string, unknown>;
            const updatedData: Record<string, unknown> = {
              ...currentData,
              pin: updatedPin,
              cf_image_id: cloudflareResponse.cf_image_id,
              photo_url: photoUrl,
              thumbnail_url: thumbnailUrl,
              storageProvider: "cloudflare",
              mediaSchemaVersion: 2,
              url_created_at: new Date().toISOString(),
            };

            await channel.updateUserMessage(message.messageId, {
              customType: "image_uploaded",
              data: JSON.stringify(updatedData),
            });

            const {
              voiceFileUri: suggestionVoiceFileUri,
              voiceDurationMillis: suggestionVoiceDurationMillis,
            } = extractTaskSuggestionVoiceMetadata(currentData);
            queueTaskSuggestionFromImage(
              message.message,
              photoUrl,
              thumbnailUrl,
              updatedPin,
              suggestionVoiceFileUri,
              suggestionVoiceDurationMillis,
            );
            return;
          }

          const s3Data = await uploadFileToS3({
            content: job.imageUri,
            pinId,
            fileName: fileKey,
            metaData: {
              message: job.messageText || "",
              createdby: user?.user_uuid,
            },
            resourceType: "pinImage",
            project: project!.jiraProjectId,
          });

          if (s3Data.object_key) {
            // Merge object_key and pin data into message data
            const mergedDataString = mergeMessageData(message.data, {
              object_key: s3Data.object_key,
              s3ObjectKey: s3Data.object_key,
              pin: updatedPin,
            });

            await channel.updateUserMessage(message.messageId, {
              // Keep the same customType so UI still shows as processing
              customType: "client_media_processing_image",
              data: mergedDataString,
            });

            const mergedData = jsonParseWithFallback(
              mergedDataString,
              {},
            ) as Record<string, unknown>;

            // Store job info to wait for WebSocket URL response
            pendingWebSocketMediaJobs.current[clientMediaJobId] = {
              messageId: message.messageId,
              jobKind: "pin_upload",
              uploadResponse: s3Data,
              currentMessageData: mergedData,
              objectKey: s3Data.object_key, // Store object_key to match with WebSocket update
              messageText: message.message, // Store message text for task suggestion
            };
            Logger.log(
              "[Channel/processClientMediaJobIfNeeded] Pin image uploaded, waiting for WebSocket URL. clientMediaJobId:",
              clientMediaJobId,
            );
            // Message will be fully updated when WebSocket sends the final URLs
          } else {
            // If no object_key, update with pin data only
            const currentData = jsonParseWithFallback(
              message.data,
              {},
            ) as Record<string, unknown>;
            const updatedPin = {
              ...job.pin,
              id: pinResponse?.pin?.insertId,
            };
            const updatedData = {
              ...currentData,
              pin: updatedPin,
              _isSystemUpdate: true,
            };

            await channel.updateUserMessage(message.messageId, {
              customType: "",
              data: JSON.stringify(updatedData),
            });
          }
        } catch (error) {
          Logger.error(
            "[Channel/processClientMediaJobIfNeeded] Failed to process pin upload",
            error,
          );
          await channel.updateUserMessage(message.messageId, {
            customType: "",
            data: JSON.stringify({ _isSystemUpdate: true }),
          });
          showToast(t("channel.pinImageUploadFailed"), 3000, "error");
          // Clean up pending job if exists
          delete pendingWebSocketMediaJobs.current[clientMediaJobId];
          throw error;
        } finally {
          deleteChannelMediaJob(clientMediaJobId);
        }
      }

      if (job.kind === "audio_transcript") {
        setIsProcessingAudio(true);
        try {
          const transcript = await speechToText(
            job.file as unknown as File,
            undefined,
            inAppLanguage,
            auth.token,
          );

          const audioData: {
            transcript?: string;
            task?: unknown;
            _isSystemUpdate?: boolean;
          } = {
            _isSystemUpdate: true,
          };
          if (transcript) {
            audioData.transcript = transcript;
            const task = await getTaskSuggestionFromTranscript(transcript);
            if (task) audioData.task = task;
          }

          await channel.updateFileMessage(message.messageId, {
            customType: "audio",
            data: JSON.stringify(audioData),
          });
        } catch (error) {
          Logger.error(
            "[Channel/processClientMediaJobIfNeeded] Failed to process audio transcript",
            error,
          );
          await channel.updateFileMessage(message.messageId, {
            customType: "",
            data: JSON.stringify({ _isSystemUpdate: true }),
          });
          showToast(t("channel.audioTranscriptFailed"), 3000, "error");
        } finally {
          setIsProcessingAudio(false);
          deleteChannelMediaJob(clientMediaJobId);
        }
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown media job error";
      const parsed = jsonParseWithFallback(message.data, {}) as Record<
        string,
        unknown
      >;
      const clientMediaJobId = parsed.clientMediaJobId;
      if (typeof clientMediaJobId === "string" && clientMediaJobId.length > 0) {
        markChannelMediaJobFailed(clientMediaJobId, errorMessage);
      }
      Logger.error("[Channel/MediaJob] Failed to post-process message", error);
    }
  };

  const scrollToMessage = (message: any) => {
    setTimeout(() => {
      try {
        groupChannelFragmentOptions.pubsub.publish({
          type: "OVERRIDE_SEARCH_ITEM_STARTING_POINT",
          data: {
            startingPoint: message.createdAt,
            messageId: message.messageId,
          } as any,
        });
      } catch (primaryError) {
        console.warn(
          "Primary scroll method failed, trying fallback:",
          primaryError,
        );
        try {
          if (controlRef.current) {
            (controlRef.current as any).scrollToMessage?.(message.messageId, {
              animated: true,
              focusAnimated: true,
              viewPosition: 2,
            });
          }
        } catch (fallbackError) {
          console.error("All scroll methods failed:", fallbackError);
          throw new Error("Failed to scroll to message");
        }
      }
    }, SCROLL_DELAY_MS);
  };

  const getAnthropicModel = (appVersions: any): string => {
    const appVersion = appVersions?.app_versions[0];
    return (
      appVersion?.configurations?.anthropic_model || DEFAULT_ANTHROPIC_MODEL
    );
  };

  // Helper function to get task suggestion from transcript (returns task object or null)
  const getTaskSuggestionFromTranscript = async (
    transcript: string,
  ): Promise<any | null> => {
    try {
      const model = getAnthropicModel(appVersions);

      const assignees =
        listUser?.map((user: any) => user.sendbirdUser?.user_id) || [];

      const claudeResponse = await sendAnthropicRequest(
        {
          model,
          max_tokens: 1500,
          temperature: 0.1,
          messages: [
            { role: "user", content: buildPrompt(transcript, assignees) },
          ],
        },
        auth.token,
      );

      const tasks = parseClaudeResponse(claudeResponse);

      // Return first task if available
      return tasks.length > 0 ? tasks[0] : null;
    } catch (error) {
      console.error("Error in getTaskSuggestionFromTranscript:", error);
      return null;
    }
  };

  const getTaskSuggestion = async (
    message: string,
    originalMessageInfo?: any,
  ) => {
    try {
      const model = getAnthropicModel(appVersions);
      const assignees =
        listUser?.map((user: any) => user.sendbirdUser?.user_id) || [];

      const claudeResponse = await sendAnthropicRequest(
        {
          model,
          max_tokens: 1500,
          temperature: 0.1,
          messages: [
            { role: "user", content: buildPrompt(message, assignees) },
          ],
        },
        auth.token,
      );

      const tasks = parseClaudeResponse(claudeResponse);

      // Find the original message and update it to task_suggestion
      if (tasks.length > 0 && originalMessageInfo && channel) {
        let recentMessages = [];

        try {
          if (originalMessageInfo.parentMessageId) {
            // Fetch parent message and all threaded replies for the parent
            const parentMessages = await channel.getMessagesByMessageId(
              originalMessageInfo.parentMessageId,
              {
                prevResultSize: 0,
                nextResultSize: 1,
                isInclusive: true,
                includeParentMessageInfo: true,
                includeThreadInfo: true,
              },
            );

            const parentMessage = parentMessages[0];

            if (
              parentMessage &&
              typeof (parentMessage as any).getThreadedMessagesByTimestamp ===
                "function"
            ) {
              const { threadedMessages } = await (
                parentMessage as any
              ).getThreadedMessagesByTimestamp(originalMessageInfo.timestamp, {
                prevResultSize: 10,
                nextResultSize: 10,
                isInclusive: true,
                includeParentMessageInfo: true,
                includeThreadInfo: true,
              });
              // Only use threaded messages if we got results, otherwise fallback
              if (threadedMessages && threadedMessages.length > 0) {
                recentMessages = threadedMessages;
              }
            }

            // Fallback to regular message lookup if threaded lookup yielded no results
            if (recentMessages.length === 0) {
              recentMessages = await channel.getMessagesByTimestamp(
                originalMessageInfo.timestamp,
                {
                  prevResultSize: 10,
                  nextResultSize: 10,
                  isInclusive: true,
                  includeParentMessageInfo: true,
                  includeThreadInfo: true,
                },
              );
            }
          } else {
            recentMessages = await channel.getMessagesByTimestamp(
              originalMessageInfo.timestamp,
              {
                prevResultSize: 10,
                nextResultSize: 10,
                isInclusive: true,
                includeParentMessageInfo: true,
                includeThreadInfo: true,
              },
            );
          }

          // Filter messages that match content and haven't been converted to task_suggestion and from the same sender
          const matchingMessages = recentMessages.filter(
            (msg: any) =>
              msg.message === originalMessageInfo.message &&
              msg.customType !== "task_suggestion" &&
              msg.sender?.userId === userId,
          );

          // Sort by createdAt descending (newest first) and take the first match to update the most recent message
          const originalMessage = matchingMessages
            .sort((a: any, b: any) => b.createdAt - a.createdAt)
            .find(() => true);

          if (originalMessage) {
            // Set pending state ONLY when we have a task and are about to update
            setPendingTaskSuggestionMessageId(originalMessage.messageId);

            // Include image URLs if present (for camera photos with captions)
            const taskSuggestionData: Record<string, unknown> = {
              task: tasks[0],
              originalMessageInfo,
            };
            if (originalMessageInfo?.thumbnail_url) {
              taskSuggestionData.thumbnail_url =
                originalMessageInfo.thumbnail_url;
            }
            if (originalMessageInfo?.photo_url) {
              taskSuggestionData.photo_url = originalMessageInfo.photo_url;
            }
            if (originalMessageInfo?.pin) {
              taskSuggestionData.pin = originalMessageInfo.pin;
            }
            if (originalMessageInfo?.voiceFileUri) {
              taskSuggestionData.voiceFileUri =
                originalMessageInfo.voiceFileUri;
            }
            if (originalMessageInfo?.voiceDurationMillis) {
              taskSuggestionData.voiceDurationMillis =
                originalMessageInfo.voiceDurationMillis;
            }

            await channel.updateUserMessage(originalMessage.messageId, {
              message: originalMessage.message,
              data: JSON.stringify(taskSuggestionData),
              customType: "task_suggestion",
            });

            // Clear pending state after update completes
            setPendingTaskSuggestionMessageId(null);
          } else {
            // Include image URLs in fallback case
            const fallbackData: Record<string, unknown> = {
              task: tasks[0],
              originalMessageInfo,
            };
            if (originalMessageInfo?.thumbnail_url) {
              fallbackData.thumbnail_url = originalMessageInfo.thumbnail_url;
            }
            if (originalMessageInfo?.photo_url) {
              fallbackData.photo_url = originalMessageInfo.photo_url;
            }
            if (originalMessageInfo?.pin) {
              fallbackData.pin = originalMessageInfo.pin;
            }
            if (originalMessageInfo?.voiceFileUri) {
              fallbackData.voiceFileUri = originalMessageInfo.voiceFileUri;
            }
            if (originalMessageInfo?.voiceDurationMillis) {
              fallbackData.voiceDurationMillis =
                originalMessageInfo.voiceDurationMillis;
            }

            channel.sendUserMessage({
              message: tasks[0]?.summary,
              customType: "task_suggestion",
              data: JSON.stringify(fallbackData),
              pushNotificationDeliveryOption:
                PushNotificationDeliveryOption.SUPPRESS,
            });
          }
        } catch (error) {
          console.log("Error finding original message:", error);
          // Include image URLs in error fallback case
          const errorFallbackData: Record<string, unknown> = {
            task: tasks[0],
            originalMessageInfo: originalMessageInfo,
          };
          if (originalMessageInfo?.thumbnail_url) {
            errorFallbackData.thumbnail_url = originalMessageInfo.thumbnail_url;
          }
          if (originalMessageInfo?.photo_url) {
            errorFallbackData.photo_url = originalMessageInfo.photo_url;
          }
          if (originalMessageInfo?.pin) {
            errorFallbackData.pin = originalMessageInfo.pin;
          }
          if (originalMessageInfo?.voiceFileUri) {
            errorFallbackData.voiceFileUri = originalMessageInfo.voiceFileUri;
          }
          if (originalMessageInfo?.voiceDurationMillis) {
            errorFallbackData.voiceDurationMillis =
              originalMessageInfo.voiceDurationMillis;
          }

          channel.sendUserMessage({
            message: tasks[0]?.summary,
            customType: "task_suggestion",
            data: JSON.stringify(errorFallbackData),
            pushNotificationDeliveryOption:
              PushNotificationDeliveryOption.SUPPRESS,
          });
          setPendingTaskSuggestionMessageId(null);
        }
        return true; // Return true to indicate suggestions were found
      }
      // If tasks.length === 0, return false to indicate no suggestions
      // No need to clear pending state here since it was never set for non-task messages
      return false;
    } catch (error) {
      // Catch any network errors or unexpected errors
      console.error("Error in getTaskSuggestion:", error);
      // Clear pending state on error (in case it was set)
      setPendingTaskSuggestionMessageId(null);
      // Return false to indicate no suggestions
      return false;
    }
  };

  const createTaskSuggestion = async (
    messageId: number,
    task: any,
    newMessage = false,
    originalMessageInfo?: any,
    taskSuggestionMessage?: any,
  ): Promise<Issue> => {
    // Check if task already has an ID (already created)
    const taskId = task.id || task.key;
    let response: Issue;

    if (taskId) {
      // Task already exists, update it
      const updateResponse = await updateTaskMutation({
        task,
        taskId,
      });
      // Cast to Issue type (updateTask returns CreateTaskResponse which has id, key, self)
      response = updateResponse as unknown as Issue;

      // Fetch updated task from API to get the latest summary
      // This ensures we have the correct summary even if user only edited other fields
      try {
        const updatedTask = await getTaskById(response.id);
        if (updatedTask) {
          response = updatedTask;
        }
      } catch (error) {
        Logger.error("Failed to fetch updated task", error);
        // Continue with response from updateTaskMutation if fetch fails
      }
    } else {
      // Task doesn't exist, create it
      response = (await createTaskMutation(task)) as Issue;
      if (channel?.url) {
        try {
          await linkTask({
            channelId: channel.url,
            jiraTaskId: response.id,
            optimisticTaskData: {
              summary: task.summary || "",
              status: "To Do",
              due_date: task.duedate || null,
              priority: task.priority || null,
            },
          });
        } catch (error) {
          Logger.error("Failed to link task to channel", error);
        }
      }
    }

    if (channel) {
      if (newMessage) {
        channel.sendUserMessage({
          message: originalMessageInfo?.message || task.summary,
          customType: "task",
          data: JSON.stringify({
            task: response.id,
          }),
        });
      } else {
        // Check if taskSuggestionMessage is a FileMessage (audio) or UserMessage
        const isFileMessage = taskSuggestionMessage?.isFileMessage?.() || false;

        if (isFileMessage) {
          // Update FileMessage with taskId in data
          const currentData = jsonParseWithFallback(
            taskSuggestionMessage.data,
            {},
          );
          const updatedData = {
            ...currentData,
            taskId: response.id,
          };
          delete updatedData.task; // Remove task suggestion

          channel.updateFileMessage(messageId, {
            data: JSON.stringify(updatedData),
            customType: "audio", // Keep as audio type
          });
        } else {
          // Parse current message data to preserve originalMessageInfo if it exists
          const currentData = jsonParseWithFallback(
            taskSuggestionMessage.data,
            {},
          );
          // When editing task (taskId exists), get summary from updated task response
          // This ensures we have the correct summary even if user only edited other fields
          // Use task.fields.summary (from API response) or task.summary (from form) or fallback to original message
          const updatedMessage = taskId
            ? response.fields?.summary ||
              task.summary ||
              taskSuggestionMessage.message
            : taskSuggestionMessage.message;

          // Convert Issue response to task data format for message storage
          // This includes all updated task information (summary, assignee, duedate, etc.)
          const taskData =
            taskId && response.fields
              ? {
                  id: response.id,
                  key: response.key,
                  summary: response.fields.summary,
                  duedate: response.fields.duedate,
                  project: response.fields.project,
                  status: response.fields.status,
                  // Preserve custom fields that might be in the original task
                  ...(jiraCustomField?.externalAssigneeUserId && {
                    [jiraCustomField.externalAssigneeUserId]:
                      response.fields[jiraCustomField.externalAssigneeUserId],
                  }),
                  ...(jiraCustomField?.externalReporterUserId && {
                    [jiraCustomField.externalReporterUserId]:
                      response.fields[jiraCustomField.externalReporterUserId],
                  }),
                  ...(jiraCustomField?.keyplanId && {
                    [jiraCustomField.keyplanId]:
                      response.fields[jiraCustomField.keyplanId],
                  }),
                  labels: response.fields.labels,
                  attachment: response.fields.attachment,
                }
              : response.id; // Fallback to just task ID if response doesn't have fields

          // Update UserMessage with updated task data and preserve originalMessageInfo, image URLs, isEdited, pin, and voice file if exists
          await channel.updateUserMessage(messageId, {
            message: updatedMessage,
            data: JSON.stringify({
              task: taskData,
              ...(currentData.originalMessageInfo && {
                originalMessageInfo: currentData.originalMessageInfo,
              }),
              // Preserve image URLs for camera photos with captions
              ...(currentData.thumbnail_url && {
                thumbnail_url: currentData.thumbnail_url,
              }),
              ...(currentData.photo_url && {
                photo_url: currentData.photo_url,
              }),
              // Preserve pin data for camera photos with pins
              ...(currentData.pin && {
                pin: currentData.pin,
              }),
              // Preserve voice file data for camera photos with voice captions
              // Prioritize voiceFile from currentData, fallback to originalMessageInfo
              ...(currentData.voiceFile
                ? { voiceFile: currentData.voiceFile }
                : currentData.originalMessageInfo?.voiceFileUri
                  ? {
                      voiceFile: {
                        url: currentData.originalMessageInfo.voiceFileUri,
                        uri: currentData.originalMessageInfo.voiceFileUri,
                        durationMillis:
                          currentData.originalMessageInfo.voiceDurationMillis,
                      },
                    }
                  : {}),
              ...(currentData.isEdited && {
                isEdited: currentData.isEdited,
              }),
            }),
            customType: "task",
          });
        }
      }
    }
    return response as Issue;
  };

  const completeTask = async () => {
    if (focusedTask) {
      if (image) {
        image.fileName = JIRA_COMPLETION_IMAGE_NAME;

        await uploadAttachmentMutation({
          file: image,
          issueId: focusedTask.id,
        });
      }

      await transitionTaskMutation({
        taskId: focusedTask.id,
      });
      resetState();
      router.push("/task-completed");
    }
  };

  // Upload a single photo to the channel
  const uploadSinglePhoto = async (
    photoToUpload: CameraCapturedPicture,
    photoPin?: Pin,
    photoMessage?: string,
    galleryId?: string,
    voiceFileUri?: string,
    voiceDurationMillis?: number,
  ) => {
    if (!photoToUpload?.uri || !channel) {
      Logger.log(
        "[Channel/uploadSinglePhoto] Skipped: missing photo URI or channel",
      );
      return;
    }

    try {
      // Set photo name to match preview format: "📷 Sent a photo"
      const photoLabel = tChat("labels.sentAPhoto") || "Sent a photo";
      const photoName = `📷 ${photoLabel}`;
      // Prepare message data
      const messageData: Record<string, unknown> = {};
      if (galleryId) {
        messageData.galleryId = galleryId;
      }
      let clientMediaJobId: string | undefined;
      let customType: string | undefined;

      if (photoPin) {
        // Create job for pin upload (will run in background)
        clientMediaJobId = createClientMediaJobId();
        pendingClientMediaJobs.current[clientMediaJobId] = {
          kind: "pin_upload",
          imageUri: photoToUpload.uri,
          pin: photoPin,
          messageText: photoMessage,
        };
        saveChannelMediaJob({
          id: clientMediaJobId,
          channelUrl,
          kind: "pin_upload",
          createdAt: Date.now(),
          attempts: 0,
          status: "pending",
          payload: {
            imageUri: photoToUpload.uri,
            pin: photoPin,
            messageText: photoMessage,
          },
        });
        messageData.pin = photoPin;
        messageData.clientMediaJobId = clientMediaJobId;

        customType = "client_media_processing_image";
      } else {
        // If photo doesn't have pin, create job for S3 upload (will run in background)
        clientMediaJobId = createClientMediaJobId();
        pendingClientMediaJobs.current[clientMediaJobId] = {
          kind: "image_s3",
          imageUri: photoToUpload.uri,
          messageText: photoMessage,
          galleryId,
        };
        saveChannelMediaJob({
          id: clientMediaJobId,
          channelUrl,
          kind: "image_s3",
          createdAt: Date.now(),
          attempts: 0,
          status: "pending",
          payload: {
            imageUri: photoToUpload.uri,
            messageText: photoMessage,
            galleryId,
          },
        });
        messageData.clientMediaJobId = clientMediaJobId;
        customType = "client_media_processing_image";
      }

      // Store message content in editedMessageContent for edit feature
      if (photoMessage && photoMessage !== photoName) {
        messageData.editedMessageContent = photoMessage;
      }
      messageData.storageProvider = "cloudflare";
      messageData.mediaSchemaVersion = 2;

      // Send voice file as Sendbird file message to get Sendbird URL (like AudioMessageRenderer)
      // This ensures we have a permanent URL that works across devices
      if (voiceFileUri && voiceDurationMillis !== undefined && channel) {
        try {
          const uriWithoutQuery = voiceFileUri.split("?")[0];
          const audioExtension = uriWithoutQuery?.split(".").at(-1) || "m4a";

          // Send voice file as Sendbird file message to get the URL
          // Use Promise pattern to wait for the message to be sent
          const sentVoiceMessage = await new Promise<SendbirdFileMessage>(
            (resolve, reject) => {
              channel
                .sendFileMessage({
                  file: {
                    uri: voiceFileUri,
                    type: `audio/${audioExtension === "m4a" ? "mp4" : audioExtension}`,
                    name: `voice_${Date.now()}.${audioExtension}`,
                  } as any,
                  customType: "temp_voice_for_url", // Special customType to hide this temporary message
                  data: JSON.stringify({
                    transcript: "", // Will be filled later if needed
                  }),
                })
                .onSucceeded((sentMessage) => {
                  if (sentMessage.isFileMessage()) {
                    resolve(sentMessage as SendbirdFileMessage);
                  } else {
                    reject(new Error("Sent message is not a file message"));
                  }
                })
                .onFailed((error) => {
                  reject(error);
                });
            },
          );

          const sendbirdUrl = sentVoiceMessage.url;
          Logger.log(
            "[Channel/uploadSinglePhoto] Voice file sent to Sendbird, URL:",
            sendbirdUrl,
          );

          // Store Sendbird URL in photo message data
          messageData.voiceFile = {
            url: sendbirdUrl, // Use Sendbird URL (permanent, works across devices)
            uri: voiceFileUri, // Keep local URI as fallback
            durationMillis: voiceDurationMillis,
          };

          // Delete the voice file message immediately - we only needed it to get the URL
          // The voice will be played from the photo message, not as a separate message
          try {
            await channel.deleteMessage(sentVoiceMessage);
            Logger.log(
              "[Channel/uploadSinglePhoto] Deleted redundant voice file message",
            );
          } catch (deleteError) {
            Logger.error(
              "[Channel/uploadSinglePhoto] Failed to delete voice file message (non-critical):",
              deleteError,
            );
            // Non-critical error - continue with photo upload even if deletion fails
          }
        } catch (error) {
          Logger.error(
            "[Channel/uploadSinglePhoto] Failed to send voice file to Sendbird",
            error,
          );
          // Fallback: store local URI (will only work on same device)
          messageData.voiceFile = {
            uri: voiceFileUri,
            durationMillis: voiceDurationMillis,
          };
        }
      }

      // Add file data to message data
      messageData.file = {
        uri: photoToUpload.uri,
        name: photoMessage || photoName,
        type: "image/jpeg",
        size: undefined, // Photo size not available from CameraCapturedPicture
      };

      // Send user message with file data instead of file message
      await channel.sendUserMessage({
        message: photoMessage || photoName,
        customType: customType,
        data: JSON.stringify(messageData),
        translationTargetLanguages: getSelectedLanguageCode(
          messageLanguage,
          secondLanguage,
        ),
      });
    } catch (error) {
      // Check if it's a network error
      const errorMessage = error instanceof Error ? error.message : "";
      const isNetworkError =
        errorMessage.toLowerCase().includes("network") ||
        errorMessage.toLowerCase().includes("connection") ||
        errorMessage.toLowerCase().includes("timeout");

      if (isNetworkError) {
        showToast(
          t("channel.networkErrorSendingMessage") ||
            t("channel.imageUploadFailed"),
          3000,
          "error",
        );
      } else {
        showToast(t("channel.imageUploadFailed"), 3000, "error");
      }
      throw error; // Re-throw to allow caller to handle
    }
  };

  const uploadSingleVideo = async (
    videoItem: SelectedMediaItem,
    videoMessage?: string,
    galleryId?: string,
  ) => {
    if (!videoItem?.uri || !channel) {
      Logger.log(
        "[Channel/uploadSingleVideo] Skipped: missing video URI or channel",
      );
      return;
    }

    try {
      const videoLabel = tChat("labels.sentAVideo") || "Sent a video";
      const videoName = `🎬 ${videoLabel}`;

      const projectId = project?.jiraProjectId
        ? parseInt(project.jiraProjectId, 10)
        : undefined;

      const clientMediaJobId = createClientMediaJobId();
      const file: LocalFileLike = {
        uri: videoItem.uri,
        name: videoMessage || videoName,
        type: "video/mp4",
        size: undefined,
      };

      pendingClientMediaJobs.current[clientMediaJobId] = {
        kind: "video_uuid",
        file,
        projectId,
        galleryId,
      };
      saveChannelMediaJob({
        id: clientMediaJobId,
        channelUrl,
        kind: "video_uuid",
        createdAt: Date.now(),
        attempts: 0,
        status: "pending",
        payload: { file, projectId, galleryId },
      });

      const messageData: Record<string, unknown> = {
        clientMediaJobId,
        file: {
          uri: videoItem.uri,
          name: videoMessage || videoName,
          type: "video/mp4",
          size: undefined,
        },
      };
      if (galleryId) {
        messageData.galleryId = galleryId;
      }
      if (videoMessage && videoMessage !== videoName) {
        messageData.editedMessageContent = videoMessage;
      }

      await channel.sendUserMessage({
        message: videoMessage || videoName,
        customType: "client_media_processing_video",
        data: JSON.stringify(messageData),
        translationTargetLanguages: getSelectedLanguageCode(
          messageLanguage,
          secondLanguage,
        ),
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "";
      const isNetworkError =
        errorMessage.toLowerCase().includes("network") ||
        errorMessage.toLowerCase().includes("connection") ||
        errorMessage.toLowerCase().includes("timeout");

      if (isNetworkError) {
        showToast(
          t("channel.networkErrorSendingMessage") ||
            t("channel.videoUploadFailed"),
          3000,
          "error",
        );
      } else {
        showToast(
          t("channel.videoUploadFailed") || t("channel.imageUploadFailed"),
          3000,
          "error",
        );
      }
      throw error;
    }
  };

  const uploadGalleryPhotos = async (
    photos: CameraCapturedPicture[],
    galleryId: string,
  ) => {
    if (!channel || photos.length === 0) return;

    let failedCount = 0;
    const totalCount = photos.length;
    const CONCURRENT_GALLERY_UPLOADS = 3;
    let nextIndex = 0;

    const uploadWorker = async (): Promise<void> => {
      while (true) {
        const currentIndex = nextIndex;
        nextIndex += 1;

        if (currentIndex >= totalCount) {
          return;
        }

        const photo = photos[currentIndex];
        if (!photo) {
          continue;
        }

        try {
          await uploadSinglePhoto(photo, undefined, undefined, galleryId);
        } catch (error) {
          failedCount += 1;
          Logger.error(
            `[Channel/uploadGalleryPhotos] Cloudflare gallery upload failed at index ${currentIndex}`,
            error instanceof Error ? error : new Error(String(error)),
          );
        }
      }
    };

    const workerCount = Math.min(CONCURRENT_GALLERY_UPLOADS, totalCount);
    await Promise.all(
      Array.from({ length: workerCount }, () => uploadWorker()),
    );

    if (failedCount > 0) {
      const partialFailureMessage =
        t("channel.galleryImagePartialUploadFailed", {
          failed: failedCount,
          total: totalCount,
        }) || `${failedCount}/${totalCount} gallery photos failed to upload.`;
      showToast(partialFailureMessage, 3000, "error");
    }

    if (failedCount === totalCount) {
      throw new Error("All gallery photo uploads failed");
    }

    if (failedCount > 0) {
      throw new Error(`Gallery upload: ${failedCount}/${totalCount} failed`);
    }
  };

  // Handle photo/video upload when photo state changes (single item flow)
  useEffect(() => {
    const handlePhoto = async () => {
      if (photo && photo.uri && channel) {
        try {
          if (photo.mediaType === "video") {
            await uploadSingleVideo(photo, messagePhoto);
          } else {
            await uploadSinglePhoto(
              photo,
              pin,
              messagePhoto,
              undefined,
              voiceFileUri,
              voiceDurationMillis,
            );
          }
        } finally {
          setPhoto(undefined);
          setMessagePhoto(undefined);
          setPin(undefined);
          setVoiceFileUri(undefined);
          setVoiceDurationMillis(undefined);
        }
      }
    };
    handlePhoto();
  }, [
    photo,
    channel,
    pin,
    project,
    messagePhoto,
    voiceFileUri,
    voiceDurationMillis,
    user,
    tChat,
    t,
    setPhoto,
    messageLanguage,
    secondLanguage,
  ]);

  // Trigger task suggestion after message is sent
  useEffect(() => {
    if (temp.pendingTaskSuggestion && channel) {
      const pendingTaskSuggestion = temp.pendingTaskSuggestion;
      const pendingTaskSuggestionChannelUrl =
        typeof pendingTaskSuggestion?.channelUrl === "string"
          ? pendingTaskSuggestion.channelUrl
          : null;

      // `pendingTaskSuggestion` is stored globally (and persisted), so only
      // resolve it in the channel where it originated.
      if (!pendingTaskSuggestionChannelUrl) {
        setTemp((prev) => ({
          ...prev,
          pendingTaskSuggestion: undefined,
        }));
        return;
      }

      if (pendingTaskSuggestionChannelUrl !== channelUrl) {
        return;
      }

      const { message } = pendingTaskSuggestion;

      const timer = setTimeout(() => {
        getTaskSuggestion(message, pendingTaskSuggestion);
        setTemp((prev) => ({
          ...prev,
          pendingTaskSuggestion: undefined,
        }));
      }, 500);

      return () => clearTimeout(timer);
    }
  }, [temp.pendingTaskSuggestion, channel, channelUrl]);

  // Track if we've already attempted to refetch for this channel URL to prevent infinite loops
  const lastRefetchedChannelRef = useRef<string | null>(null);

  // Update selected project when channel URL changes or projects data updates
  useEffect(() => {
    if (!isChannelScreenFocused || !channelUrl || !projectsData) return;

    const allProjects = projectsData.projects || [];

    // Find the project that contains this channel URL
    const channelProject = allProjects.find((proj: Project) =>
      proj.sendbirdChannelIds?.includes(channelUrl),
    );

    // If channel is not found in current projects data and we haven't refetched for this channel yet, refetch
    if (!channelProject && lastRefetchedChannelRef.current !== channelUrl) {
      lastRefetchedChannelRef.current = channelUrl;
      refetchProjects()
        .then((result) => {
          // After refetch, check again with fresh data
          const freshProjects = result.data?.projects || [];
          const foundProject = freshProjects.find((proj: Project) =>
            proj.sendbirdChannelIds?.includes(channelUrl),
          );

          // Update project state if found and different from current
          if (foundProject && foundProject.id !== project?.id) {
            setProject(foundProject);
          }
        })
        .catch((error) => {
          console.error("Error refetching projects:", error);
          // Reset refetch flag on error so we can retry later
          lastRefetchedChannelRef.current = null;
        });
      return;
    }

    // If channel project is found and different from current project, update it
    if (channelProject && channelProject.id !== project?.id) {
      setProject(channelProject);
      // Reset refetch tracking when we successfully find the project
      lastRefetchedChannelRef.current = null;
    }
  }, [
    channelUrl,
    isChannelScreenFocused,
    projectsData,
    project?.id,
    refetchProjects,
    setProject,
  ]);

  // Handle Android hardware back button
  useEffect(() => {
    if (Platform.OS !== "android") return;

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        // Use the same navigation logic as onPressHeaderLeft
        router.dismissTo({
          pathname: "/project/[id]",
          params: {
            id: project?.id || "",
          },
        });
        return true; // Prevent default back behavior
      },
    );

    return () => backHandler.remove();
  }, [project?.id]);

  if (!channel) return null;

  const renderMessageData = (message: any) => {
    if (message.data) {
      const data = JSON.parse(message.data);
      // Check for task FIRST - task messages should render TaskInChat even if they have a pin
      if (data.task) {
        // Handle task messages with images that need S3 URL updates
        // If message has object_key but no URLs, set up pending job for WebSocket
        const objectKey = (data.object_key || data.s3ObjectKey) as
          | string
          | undefined;
        const hasUrls = data.photo_url || data.thumbnail_url;
        const hasFile = data.file?.uri;

        if (objectKey && !hasUrls && hasFile && message.messageId) {
          // Create a unique job ID for this task message
          const taskImageJobId = `task_image_${message.messageId}`;

          // Only set up if not already pending
          if (!pendingWebSocketMediaJobs.current[taskImageJobId]) {
            pendingWebSocketMediaJobs.current[taskImageJobId] = {
              messageId: message.messageId,
              jobKind: "image_s3",
              currentMessageData: data,
              objectKey: objectKey,
            };
            Logger.log(
              "[Channel/renderMessageData] Set up pending job for task image:",
              taskImageJobId,
              objectKey,
            );
          }
        }
        // Handle both task ID (string) and task object (after edit)
        const taskId = typeof data.task === "string" ? data.task : data.task.id;
        // Get image URL from message data (for camera photos with caption that created this task)
        const taskImageUrl =
          data.thumbnail_url ||
          data.photo_url ||
          data.originalMessageInfo?.thumbnail_url ||
          data.originalMessageInfo?.photo_url ||
          data.file?.uri;
        return (
          <TaskInChat
            id={taskId}
            users={users}
            jiraCustomField={jiraCustomField as JiraCustomField}
            completeTask={(_task) => {
              if (isTaskDone(_task)) {
                return;
              }
              setFocusedTask(_task);
              setImage(null);
              completeTask();
            }}
            taskName={message.message}
            messageText={
              (message as SendbirdUserMessage).mentionedMessageTemplate ||
              message.message
            } //display input text instead of task name
            projectId={project?.jiraProjectId || ""}
            channel={channel}
            message={message}
            triggerTranslateId={messageToTranslate}
            onTranslateTriggered={() => setMessageToTranslate(null)}
            onTranslationStateChange={handleTranslationStateChange}
            onPress={(issue) => {
              router.push({
                pathname: "/create-edit-todo",
                params: {
                  taskId: issue?.id,
                  ...(taskImageUrl && { chatImageUrl: taskImageUrl }),
                },
              });
            }}
          />
        );
      }

      // Check for pin AFTER task - regular pin images (without task) should render PinOverlay
      if (data.pin) {
        // Position pin overlay relative to image area only, not the entire message container
        // The image has fixed width 240px, height varies (160px default, taller for portrait)
        // We wrap in a View that matches image dimensions to ensure pin stays within image bounds
        return (
          <PinOverlay
            message={message}
            onPress={() => setPinFileMessage(message as FileMessage)}
          />
        );
      }
    }
  };

  return (
    <>
      <AnimatedKeyboardAvoidingView
        style={{ flex: 1, paddingBottom: insets.bottom }}
      >
        <GroupChannelFragment
          channel={channel}
          searchItem={searchItem}
          defaultMessage={temp.task?.summary || initialDraft}
          onInputTextChange={handleInputTextChange}
          onMessageSent={clearDraft}
          onPressMediaMessage={(fileMessage, deleteMessage) => {
            deleteMessageRef.current = deleteMessage;
            setFileMessage(fileMessage);
          }}
          {...({
            onTranslateMessage: (
              message: SendbirdUserMessage | SendbirdFileMessage,
            ) => {
              if (message.isUserMessage()) {
                // Set message ID to trigger translation in TranslatedTextMessage component
                setMessageToTranslate(message.messageId.toString());
              }
            },
            isMessageTranslated: (messageId: string) =>
              translatedMessages.has(messageId),
            getTranslatedText: (messageId: string) => {
              if (!channel?.url) return undefined;
              const translation = getTranslation(channel.url, messageId);

              if (!translation) return undefined;

              // Return first language translation if available, otherwise second language
              const firstLangTranslation =
                translation.translations[messageLanguage || "en"];
              const secondLangTranslation =
                translation.translations[secondLanguage || "en"];

              // Find first translation that is different from original text
              if (
                firstLangTranslation &&
                firstLangTranslation !== translation.originalText
              ) {
                return firstLangTranslation;
              }
              if (
                secondLangTranslation &&
                secondLangTranslation !== translation.originalText
              ) {
                return secondLangTranslation;
              }

              // Return any translation that differs from original
              for (const [, translatedText] of Object.entries(
                translation.translations,
              )) {
                if (translatedText !== translation.originalText) {
                  return translatedText;
                }
              }

              return undefined;
            },
            onBeforeUpdateUserMessage: (params: any) => {
              // Delete translation when message is edited
              // if (channel?.url) {
              //   deleteTranslation(channel.url, params.messageId.toString());
              //   // Remove from translatedMessages state
              //   setTranslatedMessages((prev) => {
              //     const newSet = new Set(prev);
              //     newSet.delete(params.messageId.toString());
              //     return newSet;
              //   });
              // }
              return params;
            },
            onBeforeUpdateFileMessage: (params: any) => {
              // When user edits a file message, remove the _isSystemUpdate flag
              // so that "(edited)" indicator shows correctly
              if (params.data) {
                try {
                  const data = JSON.parse(params.data);
                  if (data._isSystemUpdate) {
                    delete data._isSystemUpdate;
                    params.data = JSON.stringify(data);
                  }
                } catch {
                  // If parsing fails, leave data as is
                }
              }
              return params;
            },
          } as any)}
          renderNewMessagesButton={() => {
            return null;
          }}
          renderCustomTypeMessage={({ message }) => {
            // Only scroll to search message once, on first render
            if (
              searchItem?.startingPoint &&
              message.createdAt === searchItem.startingPoint &&
              !hasScrolledToSearchMessageRef.current
            ) {
              hasScrolledToSearchMessageRef.current = true;
              scrollToMessage(message);
            }
            const messageWithTranslations = message as MessageWithTranslations;

            if (message.isUserMessage?.() && message.ogMetaData) {
              return (
                <TranslatedTextMessage
                  firstLanguage={messageLanguage || "en"}
                  secondLanguage={secondLanguage || "en"}
                  message={message as SendbirdUserMessage}
                  messageWithTranslations={messageWithTranslations}
                  messageLanguage={messageLanguage}
                  channel={channel}
                  triggerTranslateId={messageToTranslate}
                  onTranslateTriggered={() => setMessageToTranslate(null)}
                  onTranslationStateChange={handleTranslationStateChange}
                />
              );
            }

            // Handle messages with client_media_processing customType
            // All messages are now user messages with file data in message.data
            if (
              message.customType === "client_media_processing_video" ||
              message.customType === "client_media_processing_image" ||
              message.customType === "client_media_processing_audio"
            ) {
              void processClientMediaJobIfNeeded(
                message as SendbirdUserMessage,
              );
            }

            // Hide temporary voice messages used only to get Sendbird URL
            // These are deleted immediately after getting the URL
            if (
              message.isFileMessage() &&
              message.customType === "temp_voice_for_url"
            ) {
              return null; // Don't render temporary voice messages
            }

            // Handle voice messages (from Sendbird recorder) and audio files
            // These are still file messages from Sendbird recorder

            if (
              message.isFileMessage() &&
              (message.customType === "audio" ||
                message.customType === "client_media_processing_audio")
            ) {
              const fileMessage = message as SendbirdFileMessage;
              const fileName = fileMessage.name || "";
              const mimeType = fileMessage.type || "";
              const isVoice =
                isVoiceMessage(message) ||
                getMessageType(message) === "file.voice";
              const isAudio = isVoice || isAudioFile(fileName, mimeType);
              if (isAudio) {
                return (
                  <AudioMessageRenderer
                    customType={message.customType}
                    message={message}
                    fileMessage={fileMessage}
                    channel={channel}
                    users={users || []}
                    currentUser={user?.user_uuid || ""}
                    projectId={project?.jiraProjectId || ""}
                    jiraCustomField={jiraCustomField as JiraCustomField}
                    focusedTask={focusedTask}
                    setFocusedTask={setFocusedTask}
                    setImage={setImage}
                    completeTask={completeTask}
                    onCreateTask={createTaskSuggestion}
                    onTranslateMessage={(msg) => {
                      setMessageToTranslate(msg.messageId.toString());
                    }}
                    triggerTranslateId={messageToTranslate}
                    onTranslateTriggered={() => setMessageToTranslate(null)}
                    onTranslationStateChange={handleTranslationStateChange}
                  />
                );
              }
            }

            // // Handle messages with pin (images with pin after processing)
            // // These are user messages with pin and file data in message.data
            // // BUT: Skip if customType is "client_media_processing_image" (will be handled below with loading)
            // if (
            //   message.isUserMessage() &&
            //   message.customType !== "client_media_processing_image"
            // ) {
            //   const userMessage = message as SendbirdUserMessage;
            //   const data = jsonParseWithFallback(
            //     userMessage.data,
            //     {},
            //   ) as Record<string, unknown>;

            //   const hasPin = !!data.pin;
            //   const fileData = data.file as
            //     | {
            //         uri?: string;
            //         name?: string;
            //         type?: string;
            //         size?: number;
            //       }
            //     | undefined;
            //   const thumbnailUrl = (data.thumbnail_url ||
            //     data.url ||
            //     data.s3Url) as string | undefined;
            //   const photoUrl = (data.photo_url ||
            //     thumbnailUrl ||
            //     fileData?.uri) as string | undefined;

            //   // If message has pin and file data, render as image
            //   // Use S3 URL from API if available, fallback to file.uri (local) if not
            //   if (
            //     hasPin &&
            //     (fileData?.uri || data.url || data.s3Url || data.thumbnail_url)
            //   ) {
            //     // Use thumbnail_url for channel display, photo_url for full view

            //     const fileType = fileData?.type || "";
            //     const isImage = getFileType(fileType) === "image";
            //     const pin = data.pin as Pin | undefined;
            //     const hasValidPin = pin && (pin.id || pin.keyplan_id);

            //     if (isImage && thumbnailUrl) {
            //       // Get message text, check editedMessageContent first
            //       let messageText = userMessage.message || "";
            //       if (data.editedMessageContent !== undefined) {
            //         messageText = data.editedMessageContent as string;
            //       }

            //       const photoLabel =
            //         tChat("labels.sentAPhoto") || "Sent a photo";
            //       const photoName = `📷 ${photoLabel}`;
            //       const isPhotoMessage =
            //         messageText === photoName ||
            //         messageText === "📷 Sent a photo" ||
            //         messageText.includes("Sent a photo");

            //       return (
            //         <TouchableOpacity
            //           onPress={() => {
            //             // Open image in full screen view using photo_url (full resolution)
            //             if (photoUrl) {
            //               setFileMessage({
            //                 url: photoUrl,
            //                 name: userMessage.message || "Image",
            //                 type: fileType || "image/jpeg",
            //                 sender: userMessage.sender,
            //                 createdAt: userMessage.createdAt,
            //                 messageId: userMessage.messageId,
            //                 data: userMessage.data,
            //               } as any);
            //             }
            //           }}
            //           activeOpacity={0.9}
            //         >
            //           <View
            //             style={{
            //               maxWidth: 300,
            //               borderRadius: 12,
            //               overflow: "hidden",
            //               backgroundColor: "#f0f0f0",
            //               position: "relative",
            //             }}
            //           >
            //             <Image
            //               source={{ uri: thumbnailUrl }}
            //               style={{
            //                 width: "100%",
            //                 aspectRatio: 1,
            //               }}
            //               resizeMode="cover"
            //             />
            //             {/* Pin indicator - small image in bottom right corner */}
            //             {hasValidPin && (
            //               <TouchableOpacity
            //                 onPress={() => {
            //                   setPinFileMessage(userMessage as any);
            //                 }}
            //                 style={{
            //                   position: "absolute",
            //                   width: 60,
            //                   height: 60,
            //                   right: 8,
            //                   bottom: 8,
            //                 }}
            //               >
            //                 <Image
            //                   source={require("@/assets/images/pin.png")}
            //                   style={{
            //                     width: "100%",
            //                     height: "100%",
            //                   }}
            //                   resizeMode="contain"
            //                 />
            //               </TouchableOpacity>
            //             )}
            //           </View>
            //         </TouchableOpacity>
            //       );
            //     }
            //   }
            // }

            if (
              message.customType === "client_media_processing_video" ||
              message.customType === "client_media_processing_image"
            ) {
              // Don't show processing indicator if message sending failed
              if (
                "sendingStatus" in message &&
                message.sendingStatus === "failed"
              ) {
                return null;
              }

              // Don't show loading for old messages (stuck/failed)
              const messageAge = Date.now() - message.createdAt;
              const MAX_PROCESSING_TIME = 1 * 60 * 1000;
              if (messageAge > MAX_PROCESSING_TIME) {
                return null;
              }

              const data = jsonParseWithFallback(message.data, {}) as Record<
                string,
                unknown
              >;
              const jobId = data.clientMediaJobId;

              // Check if message already has URLs (already processed)
              const hasPhotoUrl = data.photo_url || data.thumbnail_url;
              if (hasPhotoUrl) {
                // Message already has URLs, don't show loading
                return null;
              }

              // Get file data from message data
              const fileData = data.file as
                | {
                    uri?: string;
                    name?: string;
                    type?: string;
                    size?: number;
                  }
                | undefined;

              // Prioritize S3 URL from API (data.url or data.s3Url), fallback to file.uri (local)
              const s3Url = (data.url || data.s3Url) as string | undefined;
              const fileUri = s3Url || fileData?.uri || "";
              const fileType = fileData?.type || "";
              const isImage = getFileType(fileType) === "image";
              const isVideo = fileData
                ? isVideoFile({
                    uri: fileData.uri,
                    type: fileData.type,
                    name: fileData.name,
                  } as any)
                : false;

              // If no file URI, nothing to display
              if (!fileUri) {
                return null;
              }

              // Check if job is in pendingWebSocketMediaJobs (actively waiting for WebSocket)
              const pendingJob =
                typeof jobId === "string"
                  ? pendingWebSocketMediaJobs.current[jobId]
                  : null;

              const job =
                typeof jobId === "string" ? getChannelMediaJob(jobId) : null;
              const isFailed = job?.status === "failed";
              const isVideoProcessing =
                message.customType === "client_media_processing_video";

              // Show loading overlay if:
              // - Job is actively pending (in pendingWebSocketMediaJobs), OR
              // - Job hasn't been restored yet but message is still processing (no URL yet)
              // Don't show loading if job failed
              const shouldShowLoading =
                !isFailed && (pendingJob !== null || !hasPhotoUrl);

              // Get galleryId from message data
              const msgGalleryId = data.galleryId as string | undefined;
              const currentItem: GalleryMediaItem = {
                url: fileUri,
                isVideo: isVideo,
              };

              let processingGalleryItems: GalleryMediaItem[] = [];
              if (msgGalleryId) {
                processingGalleryItems =
                  processingGalleryRef.current.get(msgGalleryId) || [];

                if (shouldShowLoading) {
                  if (!processingGalleryItems.some((i) => i.url === fileUri)) {
                    processingGalleryItems = [
                      ...processingGalleryItems,
                      currentItem,
                    ];
                    processingGalleryRef.current.set(
                      msgGalleryId,
                      processingGalleryItems,
                    );
                  }
                } else {
                  processingGalleryItems = processingGalleryItems.filter(
                    (i) => i.url !== fileUri,
                  );
                  if (processingGalleryItems.length === 0) {
                    processingGalleryRef.current.delete(msgGalleryId);
                  } else {
                    processingGalleryRef.current.set(
                      msgGalleryId,
                      processingGalleryItems,
                    );
                  }
                }

                if (processingGalleryItems[0]?.url !== fileUri) {
                  return null;
                }
              }

              // Gallery → render ImageGridView for all items (images + videos)
              if (
                msgGalleryId &&
                processingGalleryItems.length > 0 &&
                (isImage || isVideo) &&
                fileUri
              ) {
                return (
                  <ImageGridView
                    mediaItems={processingGalleryItems}
                    loading={shouldShowLoading}
                  />
                );
              }

              // Single item rendering
              return (
                <>
                  {isImage && fileUri ? (
                    <ProcessingImageThumbnail
                      fileUri={fileUri}
                      shouldShowLoading={shouldShowLoading}
                      isVideoProcessing={isVideoProcessing}
                      objectKey={
                        (data.object_key || data.s3ObjectKey) as
                          | string
                          | undefined
                      }
                    />
                  ) : isVideo && fileUri ? (
                    <View style={{ width: "100%", aspectRatio: 16 / 9 }}>
                      <VideoThumbnail
                        source={fileUri}
                        fetchThumbnailFromVideoSource={(uri) =>
                          mediaService.getVideoThumbnail({
                            url: uri,
                            timeMills: 1000,
                          })
                        }
                        style={{ width: "100%", height: "100%" }}
                        iconSize={48}
                      />
                      {shouldShowLoading && (
                        <View
                          style={{
                            position: "absolute",
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            backgroundColor: "rgba(0, 0, 0, 0.3)",
                            justifyContent: "center",
                            alignItems: "center",
                          }}
                          pointerEvents="none"
                        >
                          <View
                            style={{
                              width: 48,
                              height: 48,
                              borderRadius: 1000,
                              backgroundColor: "#FFFFFF",
                              justifyContent: "center",
                              alignItems: "center",
                              elevation: 11,
                            }}
                          >
                            <LoadingIndicator
                              hideOverlay={true}
                              size={40}
                              mode="light"
                            />
                          </View>
                        </View>
                      )}
                    </View>
                  ) : (
                    <View
                      style={{
                        width: "100%",
                        aspectRatio: 16 / 9,
                        backgroundColor: "#e0e0e0",
                        justifyContent: "center",
                        alignItems: "center",
                      }}
                    >
                      <Text>{fileData?.name || "File"}</Text>
                    </View>
                  )}
                </>
              );
            }

            if (message.customType === "sitewalk_has_task_suggestions") {
              return (
                <SitewalkTaskSuggestionMessage
                  message={message as SendbirdFileMessage}
                  channel={channel}
                  users={users || []}
                  currentUser={user?.user_uuid || ""}
                  onCreateTask={createTaskSuggestion}
                />
              );
            }

            if (message.customType === "sitewalk_preparing") {
              return (
                <Box className="p-2 px-4">
                  <Text>{tProject("channel.processingSitewalk")}</Text>
                </Box>
              );
            }

            if (message.customType === "sitewalk_has_uuid") {
              const checkAndUpdateStatus = async () => {
                try {
                  const data =
                    message.data && message.data.trim() !== ""
                      ? JSON.parse(message.data)
                      : {};
                  const videoUUID = data?.videoUUID;

                  // Check if message was successfully sent (messageId > 0)
                  if (message.messageId === 0) {
                    console.warn(
                      "Message not yet sent (messageId is 0), skipping processing",
                    );
                    return;
                  }

                  // Only process if not already processed
                  if (!processedSitewalkUUIDs.current[videoUUID]) {
                    processedSitewalkUUIDs.current[videoUUID] = true;

                    const response = await getTaskSuggestionByUUID(
                      videoUUID,
                      auth.token,
                    );

                    if (response.status === 200) {
                      if (response.data.status === "completed") {
                        if (response.data.result.length === 0) {
                          await channel.updateFileMessage(message.messageId, {
                            customType: "sitewalk_no_task_suggestions",
                            data: JSON.stringify({ _isSystemUpdate: true }),
                          });
                        } else {
                          const sitewalkInfo = parseSitewalkTaskSuggestion(
                            response.data,
                          );
                          await channel.updateFileMessage(message.messageId, {
                            customType: "sitewalk_has_task_suggestions",
                            data: JSON.stringify({
                              tasks_sitewalk: sitewalkInfo,
                              _isSystemUpdate: true,
                            }),
                          });
                        }
                      } else if (response.data.status === "failed") {
                        await channel.updateFileMessage(message.messageId, {
                          customType: "sitewalk_failed_to_process",
                          data: JSON.stringify({ _isSystemUpdate: true }),
                        });
                      } else if (response.data.status === "pending") {
                        // Remove from processed cache so it can be retried
                        delete processedSitewalkUUIDs.current[videoUUID];
                      }
                    } else if (response.status === 404) {
                      await channel.updateFileMessage(message.messageId, {
                        customType: "sitewalk_no_task_suggestions",
                        data: JSON.stringify({ _isSystemUpdate: true }),
                      });
                    }
                  }
                } catch (error) {
                  console.error("Error processing sitewalk message:", error);
                }
              };

              // Trigger status check
              checkAndUpdateStatus();

              return (
                <Box className="p-2 px-4">
                  <Text>{tProject("channel.processingSitewalk")}</Text>
                </Box>
              );
            }
            if (message.customType === "sitewalk_failed_to_process") {
              return (
                <Box className="p-2 px-4">
                  <Text>{tProject("channel.failedToProcessSitewalk")}</Text>
                </Box>
              );
            }
            if (message.customType === "sitewalk_no_task_suggestions") {
              return (
                <Box className="p-2 px-4">
                  <Text>{tProject("channel.noTaskSuggestionsFound")}</Text>
                </Box>
              );
            }
            // Handle uploaded images from S3
            if (message.customType === "image_uploaded") {
              const data = jsonParseWithFallback(message.data, {}) as Record<
                string,
                unknown
              >;
              // Check and refresh URL if expired (48 hours)
              if (message.isUserMessage()) {
                void checkAndRefreshUrl(
                  message as SendbirdUserMessage,
                  "photo",
                );
              }
              // Use thumbnail_url for channel display, photo_url for full view
              const thumbnailUrl = (data.thumbnail_url ||
                data.url ||
                data.s3Url) as string | undefined;
              const photoUrl = (data.photo_url || thumbnailUrl) as
                | string
                | undefined;
              const galleryId = data.galleryId as string | undefined;
              if (galleryId && photoUrl) {
                const existingGallery =
                  galleryMessagesRef.current.get(galleryId) || [];
                if (!existingGallery.some((i) => i.url === photoUrl)) {
                  existingGallery.push({ url: photoUrl, isVideo: false });
                  galleryMessagesRef.current.set(galleryId, existingGallery);
                }
              }

              if (thumbnailUrl) {
                const userMessage = message as SendbirdUserMessage;

                const pin = data.pin as Pin | undefined;
                const hasValidPin = pin && (pin.id || pin.keyplan_id);
                const msgGalleryId = data.galleryId as string | undefined;

                let galleryItems: GalleryMediaItem[] = [];
                if (msgGalleryId) {
                  galleryItems =
                    galleryMessagesRef.current.get(msgGalleryId) || [];
                }

                const handleImageTap = (tappedIndex?: number) => {
                  if (!photoUrl) return;
                  const urls = galleryItems.map((i) => i.url);
                  const videoUrls = galleryItems
                    .filter((i) => i.isVideo)
                    .map((i) => i.url);
                  const playbackMap: Record<string, string> = {};
                  galleryItems.forEach((i) => {
                    if (i.isVideo && i.playbackUrl) {
                      playbackMap[i.url] = i.playbackUrl;
                    }
                  });
                  if (urls.length) {
                    setGalleryImages(urls);
                    setGalleryVideoUrls(videoUrls);
                    setGalleryPlaybackUrls(playbackMap);
                  } else {
                    setGalleryImages([]);
                    setGalleryVideoUrls([]);
                    setGalleryPlaybackUrls({});
                  }
                  const tappedItem =
                    tappedIndex !== undefined
                      ? galleryItems[tappedIndex]
                      : undefined;
                  const tappedUrl = tappedItem?.url ?? photoUrl;
                  const tappedType = tappedItem?.isVideo
                    ? "video/mp4"
                    : "image/jpeg";
                  setFileMessage({
                    url: tappedUrl,
                    name: userMessage.message || "Image",
                    type: tappedType,
                    sender: userMessage.sender,
                    createdAt: userMessage.createdAt,
                    messageId: userMessage.messageId,
                    data: userMessage.data,
                  } as any);
                };

                if (data.galleryId && galleryItems[0]?.url !== photoUrl) return;

                return (
                  <View
                    style={{
                      width: "100%",
                      maxWidth: 300,
                      borderRadius: 12,
                      overflow: "hidden",
                    }}
                  >
                    {data.galleryId && galleryItems[0]?.url === photoUrl ? (
                      <ImageGridView
                        mediaItems={
                          galleryMessagesRef.current.get(
                            data.galleryId as string,
                          ) || []
                        }
                        onPressImage={(index) => handleImageTap(index)}
                      />
                    ) : (
                      <View
                        style={{
                          width: "100%",
                          maxWidth: 300,
                          borderRadius: 12,
                          overflow: "hidden",
                          backgroundColor: "#f0f0f0",
                        }}
                      >
                        {/* Image container with GestureDetector - only wraps the image */}
                        <GestureDetector
                          gesture={Gesture.Tap().onEnd(() => {
                            runOnJS(handleImageTap)();
                          })}
                        >
                          <View style={{ position: "relative" }}>
                            <DynamicImage
                              uri={thumbnailUrl}
                              contentFit="cover"
                              objectKey={
                                (data.object_key || data.s3ObjectKey) as
                                  | string
                                  | undefined
                              }
                              enableRetryWithoutObjectKey={Boolean(
                                data.storageProvider === "cloudflare" &&
                                  data.cf_image_id,
                              )}
                              onUrlRefreshed={(response) => {
                                if (
                                  !channel ||
                                  !message.isUserMessage() ||
                                  (message as SendableMessage).sender
                                    ?.userId !== userId
                                )
                                  return;
                                const updatedData: Record<string, unknown> = {
                                  ...data,
                                  url_created_at: new Date().toISOString(),
                                };
                                if (response.url)
                                  updatedData.photo_url = response.url;
                                if (response.thumbnail_url)
                                  updatedData.thumbnail_url =
                                    response.thumbnail_url;
                                enqueueMessageUpdate(
                                  message.messageId,
                                  JSON.stringify(updatedData),
                                ).catch((err: unknown) =>
                                  Logger.error(
                                    "[Channel] Failed to update message with refreshed URL",
                                    err,
                                  ),
                                );
                              }}
                            />
                            {/* Pin indicator - small image in bottom right corner */}
                            {hasValidPin && (
                              <TouchableOpacity
                                onPress={() => {
                                  // TODO: Verify bug open modal on ios
                                  // setPinFileMessage(userMessage as any);
                                }}
                                style={{
                                  position: "absolute",
                                  width: 60,
                                  height: 60,
                                  right: 8,
                                  bottom: 8,
                                }}
                              >
                                <Image
                                  source={require("@/assets/images/pin.png")}
                                  style={{
                                    width: "100%",
                                    height: "100%",
                                  }}
                                  resizeMode="contain"
                                />
                              </TouchableOpacity>
                            )}
                          </View>
                        </GestureDetector>
                        {/* Message text and voice player - outside GestureDetector */}
                        {userMessage.message &&
                          userMessage.message !== "📷 Sent a photo" &&
                          userMessage.message !==
                            (tChat("labels.sentAPhoto")
                              ? `📷 ${tChat("labels.sentAPhoto")}`
                              : "📷 Sent a photo") && (
                            <Box className="p-0">
                              <TranslatedTextMessage
                                firstLanguage={messageLanguage || "en"}
                                secondLanguage={secondLanguage || "en"}
                                message={userMessage}
                                messageWithTranslations={
                                  messageWithTranslations
                                }
                                messageLanguage={messageLanguage}
                                channel={channel}
                                triggerTranslateId={messageToTranslate}
                                onTranslateTriggered={() =>
                                  setMessageToTranslate(null)
                                }
                                onTranslationStateChange={
                                  handleTranslationStateChange
                                }
                              />
                            </Box>
                          )}
                      </View>
                    )}
                    {/* Reactions */}
                    {channel && message && (
                      <ReactionAddons.Message
                        channel={channel}
                        message={message}
                      />
                    )}
                  </View>
                );
              }
            }

            // Handle uploaded videos
            if (message.customType === "video_uploaded") {
              const data = jsonParseWithFallback(message.data, {}) as Record<
                string,
                unknown
              >;
              if (message.isUserMessage()) {
                void checkAndRefreshUrl(
                  message as SendbirdUserMessage,
                  "media",
                );
              }
              const videoUUID = data?.videoUUID as string | undefined;
              const fileData = data.file as
                | {
                    uri?: string;
                    name?: string;
                    type?: string;
                    size?: number;
                  }
                | undefined;

              const photoUrl = (data.photo_url ||
                data.upload_url ||
                data.url) as string | undefined;
              const thumbnailUrl = (data.thumbnail_url || photoUrl) as
                | string
                | undefined;

              // Register video in gallery map
              const videoGalleryId = data.galleryId as string | undefined;
              const videoDisplayUrl = thumbnailUrl || photoUrl;
              const videoPlaybackUrl = photoUrl || thumbnailUrl;
              if (videoGalleryId && videoDisplayUrl) {
                const existingGallery =
                  galleryMessagesRef.current.get(videoGalleryId) || [];
                if (!existingGallery.some((i) => i.url === videoDisplayUrl)) {
                  existingGallery.push({
                    url: videoDisplayUrl,
                    isVideo: true,
                    playbackUrl: videoPlaybackUrl,
                  });
                  galleryMessagesRef.current.set(
                    videoGalleryId,
                    existingGallery,
                  );
                }

                // Skip rendering if not the first item in the gallery
                const galleryItems =
                  galleryMessagesRef.current.get(videoGalleryId) || [];
                if (galleryItems[0]?.url !== videoDisplayUrl) {
                  return null;
                }

                // First item renders the grid for the whole gallery
                const userMessage = message as SendbirdUserMessage;
                const handleGalleryTap = (tappedIndex?: number) => {
                  const urls = galleryItems.map((i) => i.url);
                  const videoUrls = galleryItems
                    .filter((i) => i.isVideo)
                    .map((i) => i.url);
                  const playbackMap: Record<string, string> = {};
                  galleryItems.forEach((i) => {
                    if (i.isVideo && i.playbackUrl) {
                      playbackMap[i.url] = i.playbackUrl;
                    }
                  });
                  setGalleryImages(urls);
                  setGalleryVideoUrls(videoUrls);
                  setGalleryPlaybackUrls(playbackMap);
                  const tappedItem =
                    tappedIndex !== undefined
                      ? galleryItems[tappedIndex]
                      : undefined;
                  const tappedUrl =
                    tappedItem?.url ?? photoUrl ?? videoDisplayUrl;
                  const tappedType = tappedItem?.isVideo
                    ? "video/mp4"
                    : "image/jpeg";
                  setFileMessage({
                    url: tappedUrl,
                    name: userMessage.message || "Video",
                    type: tappedType,
                    sender: userMessage.sender,
                    createdAt: userMessage.createdAt,
                    messageId: userMessage.messageId,
                    data: userMessage.data,
                  } as any);
                };

                return (
                  <View
                    style={{
                      width: "100%",
                      maxWidth: 300,
                      overflow: "hidden",
                    }}
                  >
                    <ImageGridView
                      mediaItems={galleryItems}
                      onPressImage={(index) => handleGalleryTap(index)}
                    />
                    {channel && message && (
                      <ReactionAddons.Message
                        channel={channel}
                        message={message}
                      />
                    )}
                  </View>
                );
              }

              if (videoUUID || photoUrl || thumbnailUrl) {
                const userMessage = message as SendbirdUserMessage;

                const handleVideoTap = () => {
                  if (!photoUrl && !videoUUID) return;

                  setFileMessage({
                    url: photoUrl || videoUUID,
                    name: userMessage.message || fileData?.name || "Video",
                    type: fileData?.type || "video/mp4",
                    sender: userMessage.sender,
                    createdAt: userMessage.createdAt,
                    messageId: userMessage.messageId,
                    data: userMessage.data,
                  } as any);
                };

                return (
                  <View>
                    <GestureDetector
                      gesture={Gesture.Tap().onEnd(() => {
                        runOnJS(handleVideoTap)();
                      })}
                    >
                      <View
                        style={{
                          maxWidth: 300,
                          borderRadius: 12,
                          overflow: "hidden",
                          backgroundColor: "#f0f0f0",
                        }}
                      >
                        {thumbnailUrl ? (
                          <VideoThumbnail
                            source={thumbnailUrl}
                            fetchThumbnailFromVideoSource={(uri) =>
                              mediaService.getVideoThumbnail({
                                url: uri,
                                timeMills: 1000,
                              })
                            }
                            style={{
                              width: "100%",
                              aspectRatio: 16 / 9,
                            }}
                            iconSize={48}
                          />
                        ) : videoUUID ? (
                          <VideoThumbnail
                            source={videoUUID}
                            fetchThumbnailFromVideoSource={(uri) =>
                              mediaService.getVideoThumbnail({
                                url: uri,
                                timeMills: 1000,
                              })
                            }
                            style={{
                              width: "100%",
                              aspectRatio: 16 / 9,
                            }}
                            iconSize={48}
                          />
                        ) : (
                          <View
                            style={{
                              width: "100%",
                              aspectRatio: 16 / 9,
                              backgroundColor: "#e0e0e0",
                              justifyContent: "center",
                              alignItems: "center",
                            }}
                          >
                            <Text>{fileData?.name || "Video"}</Text>
                          </View>
                        )}
                      </View>
                    </GestureDetector>
                    {/* Reactions */}
                    {channel && message && (
                      <ReactionAddons.Message
                        channel={channel}
                        message={message}
                      />
                    )}
                  </View>
                );
              }
            }

            if (message.customType === "task_suggestion") {
              let data = null;
              try {
                // Only parse if data is not empty
                if (message.data && message.data.trim() !== "") {
                  data = JSON.parse(message.data);
                }
              } catch (error) {
                console.log("parse task suggestion error", error);
              }
              // If data is null, empty or not the same user, render as normal text message
              if (
                !data ||
                !data.task ||
                userId !== (message as SendableMessage).sender?.userId
              ) {
                return (
                  <TranslatedTextMessage
                    firstLanguage={messageLanguage || "en"}
                    secondLanguage={secondLanguage || "en"}
                    message={message as SendbirdUserMessage}
                    messageWithTranslations={messageWithTranslations}
                    messageLanguage={messageLanguage}
                    channel={channel}
                    triggerTranslateId={messageToTranslate}
                    onTranslateTriggered={() => setMessageToTranslate(null)}
                    onTranslationStateChange={handleTranslationStateChange}
                  />
                );
              }

              return (
                <Box className="pb-2">
                  <TaskSuggestion
                    users={users}
                    currentUser={user?.user_uuid || ""}
                    suggestion={data}
                    messageText={message.message}
                    channel={channel}
                    message={message}
                    createTask={(taskToCreate) => {
                      const finalTask = taskToCreate || data.task;
                      return createTaskSuggestion(
                        message.messageId,
                        finalTask,
                        false,
                        data.originalMessageInfo,
                        message,
                      );
                    }}
                    dismiss={async () => {
                      try {
                        // Extract image-related data to preserve
                        const imageRelatedData: Record<string, unknown> = {};

                        imageRelatedData.thumbnail_url =
                          data.thumbnail_url || null;
                        imageRelatedData.photo_url = data.photo_url || null;
                        imageRelatedData.object_key = data.object_key || null;
                        imageRelatedData.s3ObjectKey = data.s3ObjectKey || null;
                        imageRelatedData.url_created_at =
                          data.url_created_at || null;
                        imageRelatedData.pin = data.pin || null;
                        imageRelatedData.file = data.file || null;
                        // Also check originalMessageInfo for image URLs
                        imageRelatedData.thumbnail_url =
                          data.originalMessageInfo?.thumbnail_url || null;
                        imageRelatedData.photo_url =
                          data.originalMessageInfo?.photo_url || null;

                        // Extract voice file data to preserve
                        // Prioritize voiceFile from data, fallback to originalMessageInfo
                        const voiceFileData =
                          data.voiceFile ||
                          (data.originalMessageInfo?.voiceFileUri
                            ? {
                                url: data.originalMessageInfo.voiceFileUri,
                                uri: data.originalMessageInfo.voiceFileUri,
                                durationMillis:
                                  data.originalMessageInfo.voiceDurationMillis,
                              }
                            : null);

                        // Check if this was originally a voice message transcription
                        const isFromVoiceMessage =
                          data.originalMessageInfo?.isVoiceTranscript;

                        // Preserve isEdited flag if message was edited by user
                        const preserveIsEdited = data.isEdited
                          ? { isEdited: true }
                          : {};

                        // Check if message is translable
                        // const isTranslated = translatedMessages.has(
                        //   String(message.messageId),
                        // );

                        if (isFromVoiceMessage) {
                          // Revert back to voice message transcription
                          await channel.updateUserMessage(message.messageId, {
                            message: message.message,
                            data: JSON.stringify({
                              ...imageRelatedData,
                              ...(voiceFileData && {
                                voiceFile: voiceFileData,
                              }),
                              ...preserveIsEdited,
                              _isSystemUpdate: true,
                            }),
                            customType: "voiceMessageTranscription",
                          });
                        } else if (
                          Object.values(imageRelatedData).some(
                            (value) => value != null,
                          )
                        ) {
                          // If there's image data, revert to image_uploaded to keep the image visible
                          await channel.updateUserMessage(message.messageId, {
                            message: message.message,
                            data: JSON.stringify({
                              ...imageRelatedData,
                              ...(voiceFileData && {
                                voiceFile: voiceFileData,
                              }),
                              ...preserveIsEdited,
                              _isSystemUpdate: true,
                            }),
                            customType: "image_uploaded",
                          });
                        } else {
                          // Update message back to normal translatable text message
                          // Use customType: "text" to keep it translatable
                          // Use _isSystemUpdate: true to prevent "(edited)" suffix
                          await channel.updateUserMessage(message.messageId, {
                            message: message.message,
                            data: JSON.stringify({
                              ...(voiceFileData && {
                                voiceFile: voiceFileData,
                              }),
                              ...preserveIsEdited,
                              _isSystemUpdate: true,
                            }),
                            customType: "text",
                          });
                        }
                      } catch (error) {
                        Logger.error(
                          "Failed to dismiss task suggestion",
                          error,
                        );
                        channel.deleteMessage(message);
                      }
                    }}
                    navigateToTask={(task) => {
                      router.push({
                        pathname: "/create-edit-todo",
                        params: {
                          summary: task.summary,
                          assignee: task.assignee,
                          duedate: task.duedate,
                        },
                      });
                    }}
                  />
                </Box>
              );
            }

            // Handle voice message transcription
            if (message.customType === "voiceMessageTranscription") {
              // Use TranslatedTextMessage for voice message transcriptions with captions
              if (message.isUserMessage()) {
                return (
                  <TranslatedTextMessage
                    firstLanguage={messageLanguage || "en"}
                    secondLanguage={secondLanguage || "en"}
                    message={message as SendbirdUserMessage}
                    messageWithTranslations={messageWithTranslations}
                    messageLanguage={messageLanguage}
                    channel={channel}
                    triggerTranslateId={messageToTranslate}
                    onTranslateTriggered={() => setMessageToTranslate(null)}
                    onTranslationStateChange={handleTranslationStateChange}
                  />
                );
              }
            }

            const data: { transcript?: string; task?: string } =
              jsonParseWithFallback(message.data, {});

            if (data.transcript) {
              return (
                <Text className="text-[#000000E0] text-[16px] font-[400] px-4 pb-2">
                  {data.transcript}
                </Text>
              );
            }

            // Handle normal text messages
            if (message.customType === "text" && !data.task) {
              // Check if this specific message is the one being processed
              const isThisMessagePending =
                pendingTaskSuggestionMessageId === message.messageId;

              if (isThisMessagePending) {
                return (
                  <PendingSuggestion
                    messageText={message.message}
                    message={message}
                  />
                );
              }

              return (
                <TranslatedTextMessage
                  firstLanguage={messageLanguage || "en"}
                  secondLanguage={secondLanguage || "en"}
                  message={message as SendbirdUserMessage}
                  messageWithTranslations={messageWithTranslations}
                  messageLanguage={messageLanguage}
                  channel={channel}
                  triggerTranslateId={messageToTranslate}
                  onTranslateTriggered={() => setMessageToTranslate(null)}
                  onTranslationStateChange={handleTranslationStateChange}
                />
              );
            }

            return renderMessageData(message) || null;
          }}
          externalControlRef={controlRef}
          onChannelDeleted={() => {}}
          onPressHeaderLeft={() => {
            // Project state is automatically updated by useEffect when channelUrl changes
            // Navigate to project route using the current project
            router.dismissTo({
              pathname: "/project/[id]",
              params: {
                id: project?.id || "",
              },
            });
          }}
          renderCustomHeader={() => {
            if (listTasks?.length === 0) return null;
            return (
              <Accordion size="md" variant="unfilled" isCollapsible={true}>
                <AccordionItem value="a" className="ml-[-24px] mr-[-24px] mb-4">
                  <AccordionTrigger className="pb-0">
                    {({ isExpanded }) => {
                      return (
                        <>
                          {isExpanded ? (
                            <Box />
                          ) : (
                            <ScrollView
                              horizontal
                              showsHorizontalScrollIndicator={false}
                            >
                              <HStack space="md" className="ml-4">
                                {listTasks?.map((task) => (
                                  <IssueChipPopover
                                    key={`issue-${task.id}`}
                                    task={task}
                                    channelId={channel?.url}
                                  />
                                ))}
                              </HStack>
                            </ScrollView>
                          )}
                          {isExpanded ? (
                            <Box className="mr-4 flex-row justify-between w-full px-4">
                              <Heading>{tProject("channel.tasks")}</Heading>
                              <AccordionIcon
                                as={ChevronUpIcon}
                                className="w-[36px] h-[36px]"
                                color="#0DA6F2"
                              />
                            </Box>
                          ) : (
                            <Box className="mr-4">
                              <AccordionIcon
                                as={ChevronDownIcon}
                                className="w-[36px] h-[36px]"
                                color="#0DA6F2"
                              />
                            </Box>
                          )}
                        </>
                      );
                    }}
                  </AccordionTrigger>
                  <AccordionContent className="pt-0">
                    <Box className="ml-4 gap-y-4">
                      <Box>
                        <HStack space="md" className="flex-wrap mt-2">
                          {listTasks?.map((task) => (
                            <IssueChipPopover
                              key={`issue-${task.id}`}
                              task={task}
                              channelId={channel?.url}
                            />
                          ))}
                        </HStack>
                      </Box>
                    </Box>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            );
          }}
          onBeforeSendUserMessage={async (param) => {
            if (temp.task && param.customType !== "task") {
              const response = await createTaskMutation(temp.task as any);
              if (channel?.url) {
                try {
                  await linkTask({
                    channelId: channel.url,
                    jiraTaskId: response.id,
                    optimisticTaskData: {
                      summary: temp.task.summary || "",
                      status: "To Do",
                      due_date: temp.task.duedate || null,
                      priority: temp.task.priority || null,
                    },
                  });
                } catch (error) {
                  Logger.error("Failed to link task to channel", error);
                }
              }

              // Prepare message data with task ID
              const messageData: Record<string, unknown> = {
                task: response.id,
              };
              if (temp.taskImage) {
                // Upload to Jira as attachment
                await uploadAttachmentMutation({
                  file: temp.taskImage,
                  issueId: response.id,
                });

                // Also upload to Cloudflare for display in chat
                try {
                  const imageUri = temp.taskImage.uri;
                  if (imageUri && project) {
                    const photoExtensions = imageUri.split(".").at(-1) || "jpg";
                    // Add random suffix to prevent collision when multiple photos are uploaded within the same millisecond
                    const fileKey = `${new Date().getTime()}_${Math.random().toString(16).slice(2)}.${photoExtensions}`;

                    const cloudflareResponse = await uploadImageToCloudflare({
                      content: imageUri,
                      fileName: fileKey,
                      metaData: {
                        message: temp.task.summary || "",
                        createdby: user?.user_uuid || "",
                        taskId: response.id,
                      },
                      resourceType: "image",
                      project: project.jiraProjectId,
                    });

                    const { photoUrl, thumbnailUrl } =
                      buildRequiredCloudflareImageUrls(
                        cloudflareResponse.cf_image_id,
                      );
                    messageData.cf_image_id = cloudflareResponse.cf_image_id;
                    messageData.photo_url = photoUrl;
                    messageData.thumbnail_url = thumbnailUrl;
                    messageData.storageProvider = "cloudflare";
                    messageData.mediaSchemaVersion = 2;
                    messageData.url_created_at = new Date().toISOString();
                    // Store local URI for immediate display while waiting for rendered image
                    messageData.file = {
                      uri: imageUri,
                      name: temp.taskImage.fileName || "image.jpg",
                      type: temp.taskImage.type || "image/jpeg",
                    };
                  }
                } catch (error) {
                  Logger.error(
                    "[Channel/onBeforeSendUserMessage] Failed to upload task image to Cloudflare",
                    error,
                  );
                  // Continue without Cloudflare upload - image is still in Jira
                }
              }

              if (temp.location && temp.keyplanId) {
                await createPinMutation.mutateAsync({
                  coordinate: temp.location,
                  taskId: response.id,
                  keyplanId: temp.keyplanId,
                });
              }
              setTemp({});

              return {
                ...param,
                message: temp.task.summary, // use summary from task instead of text input
                customType: "task",
                data: JSON.stringify(messageData),
              };
            }

            if (temp.location && temp.keyplanId) {
              await createPinMutation.mutateAsync({
                coordinate: temp.location,
                taskId: null,
                keyplanId: temp.keyplanId,
              });
            }

            // Store original message info for task suggestion
            const originalMessageInfo: {
              message: string;
              timestamp: number;
              parentMessageId?: number;
              channelUrl?: string;
              voiceFileUri?: string;
              voiceDurationMillis?: number;
            } = {
              message: param.message || "",
              timestamp: Date.now(),
              channelUrl,
            };

            if (param.parentMessageId) {
              originalMessageInfo.parentMessageId = param.parentMessageId;
            }
            const pendingMessageData = jsonParseWithFallback(
              param.data,
              {},
            ) as Record<string, unknown>;
            const {
              voiceFileUri: pendingVoiceFileUri,
              voiceDurationMillis: pendingVoiceDurationMillis,
            } = extractTaskSuggestionVoiceMetadata(pendingMessageData);
            if (pendingVoiceFileUri) {
              originalMessageInfo.voiceFileUri = pendingVoiceFileUri;
            }
            if (typeof pendingVoiceDurationMillis === "number") {
              originalMessageInfo.voiceDurationMillis =
                pendingVoiceDurationMillis;
            }

            setTemp((prev) => ({
              ...prev,
              pendingTaskSuggestion: originalMessageInfo,
            }));

            return {
              ...param,
              customType: "text",
              // ...{
              //   translationTargetLanguages: getSelectedLanguageCode(
              //     messageLanguage,
              //     secondLanguage,
              //   ),
              // },
            };
          }}
          onBeforeSendFileMessage={async (param) => {
            // Only process as sitewalk if customType is explicitly set to "sitewalk"
            // This ensures only videos from the sitewalk button are processed, not regular videos
            const isSitewalk = (param.file as any)?.customType === "sitewalk";
            const isVideo = isVideoFile(param.file);

            if (param.file) {
              // Check if file is a video

              // @ts-ignore
              if (isSitewalk) {
                try {
                  setIsCompressingVideo(true);
                  setIsBlockingSitewalkCompression(true);
                  const filePath = (param.file as any).uri.replace(
                    "file://",
                    "",
                  );
                  const fileSizeMB = await getFileSizeInMB(filePath);

                  // Get project Jira ID for S3 upload
                  const projectId = project?.jiraProjectId
                    ? parseInt(project.jiraProjectId, 10)
                    : undefined;

                  const compressedPath =
                    await compressVideoForSendbird(filePath);

                  // Validate compression result
                  if (!compressedPath || compressedPath.trim() === "") {
                    throw new Error("Compression failed: No output path");
                  }

                  // Get the compressed file size and validate
                  const cleanCompressedPath = compressedPath.replace(
                    "file://",
                    "",
                  );
                  const compressedSizeMB =
                    await getFileSizeInMB(cleanCompressedPath);

                  // Validate compressed file exists and has reasonable size
                  if (compressedSizeMB === 0) {
                    throw new Error("Compression failed: Output file is empty");
                  }

                  if (compressedSizeMB > 25) {
                    throw new Error(
                      `Video too large: ${compressedSizeMB.toFixed(2)} MB (max 25 MB)`,
                    );
                  }

                  const compressedSizeBytes = compressedSizeMB * 1024 * 1024;

                  // Verify file exists before updating param
                  const fileExists =
                    await ReactNativeBlobUtil.fs.exists(cleanCompressedPath);
                  if (!fileExists) {
                    throw new Error(
                      `Compressed file not found at: ${cleanCompressedPath}`,
                    );
                  }

                  // Update the param file with compressed video
                  param.file = {
                    ...param.file,
                    uri: compressedPath.startsWith("file://")
                      ? compressedPath
                      : `file://${compressedPath}`,
                    size: compressedSizeBytes,
                  } as typeof param.file;

                  // Persist a post-send job to upload to S3 and then update message to sitewalk_has_uuid
                  const clientMediaJobId = createClientMediaJobId();
                  const file = {
                    uri: (param.file as any).uri,
                    name: (param.file as any).name,
                    type: (param.file as any).type,
                    size: (param.file as any).size,
                  } as LocalFileLike;
                  pendingClientMediaJobs.current[clientMediaJobId] = {
                    kind: "sitewalk_uuid",
                    file,
                    projectId,
                  };
                  if (file.uri) {
                    saveChannelMediaJob({
                      id: clientMediaJobId,
                      channelUrl,
                      kind: "sitewalk_uuid",
                      createdAt: Date.now(),
                      attempts: 0,
                      status: "pending",
                      payload: { file, projectId },
                    });
                  }
                  param.data = mergeMessageData(param.data, {
                    clientMediaJobId,
                  });
                  param.customType = "sitewalk_preparing";
                } catch (error) {
                  Logger.error(
                    "📹 [Channel/Sitewalk] Failed to process video",
                    error,
                  );
                  // Show user-friendly error
                  const errorMsg =
                    error instanceof Error
                      ? error.message
                      : t("general.somethingWentWrong");
                  alert(
                    `${t("channel.videoUploadFailed")}: ${errorMsg}. ${t("channel.tryAgainOrContactSupport")}`,
                  );
                  throw error; // Re-throw to prevent message send
                } finally {
                  setIsCompressingVideo(false);
                  setIsBlockingSitewalkCompression(false);
                }
              } else if (isVideo) {
                // Handle regular video uploads (not sitewalk)
                // Don't block Sendbird send; upload to S3 in background and update message data later
                const clientMediaJobId = createClientMediaJobId();
                const projectId = project?.jiraProjectId
                  ? parseInt(project.jiraProjectId, 10)
                  : undefined;
                const file = {
                  uri: (param.file as any).uri,
                  name: (param.file as any).name,
                  type: (param.file as any).type,
                  size: (param.file as any).size,
                } as LocalFileLike;
                pendingClientMediaJobs.current[clientMediaJobId] = {
                  kind: "video_uuid",
                  file,
                  projectId,
                };
                if (file.uri) {
                  saveChannelMediaJob({
                    id: clientMediaJobId,
                    channelUrl,
                    kind: "video_uuid",
                    createdAt: Date.now(),
                    attempts: 0,
                    status: "pending",
                    payload: { file, projectId },
                  });
                }
                param.data = mergeMessageData(param.data, { clientMediaJobId });
                param.customType = "client_media_processing_video";
              }
            }

            const fileType = param.file ? (param.file as any).type || "" : "";
            const fileName = param.file ? (param.file as any).name || "" : "";

            const isImage = getFileType(fileType) === "image";
            const isAudio = isAudioFile(fileName, fileType);

            // Check if image already has pin data (images with pins are handled separately)
            const hasPinData = param.data
              ? (() => {
                  try {
                    const parsedData = JSON.parse(param.data);
                    return !!parsedData.pin;
                  } catch {
                    return false;
                  }
                })()
              : false;

            // If image without pin, upload in background and mark Cloudflare storage
            if (isImage && param.file && !isSitewalk && !hasPinData) {
              const clientMediaJobId = createClientMediaJobId();
              const imageUri = (param.file as any).uri || "";
              pendingClientMediaJobs.current[clientMediaJobId] = {
                kind: "image_s3",
                imageUri,
                messageText: param.message,
              };
              if (imageUri) {
                saveChannelMediaJob({
                  id: clientMediaJobId,
                  channelUrl,
                  kind: "image_s3",
                  createdAt: Date.now(),
                  attempts: 0,
                  status: "pending",
                  payload: { imageUri, messageText: param.message },
                });
              }
              param.data = mergeMessageData(param.data, {
                clientMediaJobId,
                storageProvider: "cloudflare",
                mediaSchemaVersion: 2,
              });
              param.customType = "client_media_processing_image";
            }

            // If audio, get transcript and task suggestion before sending
            if (Boolean(isAudio && param.file)) {
              const clientMediaJobId = createClientMediaJobId();
              const file = {
                uri: (param.file as any).uri,
                name: (param.file as any).name,
                type: (param.file as any).type,
                size: (param.file as any).size,
              } as LocalFileLike;
              pendingClientMediaJobs.current[clientMediaJobId] = {
                kind: "audio_transcript",
                file,
              };
              if (file.uri) {
                saveChannelMediaJob({
                  id: clientMediaJobId,
                  channelUrl,
                  kind: "audio_transcript",
                  createdAt: Date.now(),
                  attempts: 0,
                  status: "pending",
                  payload: { file },
                });
              }
              param.data = mergeMessageData(param.data, { clientMediaJobId });
              param.customType = "client_media_processing_audio";

              return {
                ...param,
                ...{
                  translationTargetLanguages: getSelectedLanguageCode(
                    messageLanguage,
                    secondLanguage,
                  ),
                },
              };
            }

            // Prepare file data for message
            const fileData: Record<string, unknown> = {};
            if (param.file) {
              fileData.file = {
                uri: (param.file as any).uri,
                name: (param.file as any).name,
                type: (param.file as any).type,
                size: (param.file as any).size,
              };
            }

            // Merge file data with existing param.data (which already contains clientMediaJobId, etc.)
            const messageData = mergeMessageData(param.data, fileData);

            // Send user message with file data instead of sending file message
            if (!channel) {
              throw new Error("Channel is not available");
            }
            try {
              if (!isImage && !isVideo && !isAudio) {
                return {
                  ...param,
                  ...{
                    translationTargetLanguages: getSelectedLanguageCode(
                      messageLanguage,
                      secondLanguage,
                    ),
                  },
                };
              }
              await channel.sendUserMessage({
                message: param.message || (param.file as any)?.name || "",
                customType: param.customType,
                data: messageData,
                translationTargetLanguages: getSelectedLanguageCode(
                  messageLanguage,
                  secondLanguage,
                ),
              });
              // After successfully sending user message, throw error with __skipFileMessage flag
              // This will prevent Sendbird from calling sendFileMessage without showing toast
              // The error will be caught by createGroupChannelFragment and SendInput, which check for this flag
              const cancelError = new Error(
                "File message cancelled - user message sent instead",
              );
              (cancelError as any).__skipFileMessage = true;
              throw cancelError;
            } catch (error) {
              // If this is our cancellation error, re-throw it with the flag
              if ((error as any).__skipFileMessage) {
                throw error;
              }
              Logger.error(
                "[Channel/onBeforeSendFileMessage] Failed to send user message with file data",
                error,
              );
              // Re-throw to prevent any further processing
              throw error;
            }
          }}
          renderCustomActionInput={() => {
            if (!temp.task) return null;
            return (
              <Box className="w-full flex-row justify-center items-center border-t border-background-25 pt-2 relative">
                <Box className="w-3/4">
                  <Task issue={{ fields: temp.task } as any} />
                </Box>
                <TouchableOpacity
                  onPress={() =>
                    setTemp({
                      ...temp,
                      task: undefined,
                    })
                  }
                  className="absolute right-4 top-4"
                >
                  <EvilIcons name="close" size={24} color="black" />
                </TouchableOpacity>
              </Box>
            );
          }}
          onPressCustomAction={async (type: string) => {
            if (type === "take_photo") {
              setChannel({
                id: id as string,
                idFromNotiffication: null,
                isCreateModalOpen: false,
              });

              // Hack to wait for temp to be updated
              await new Promise((resolve) =>
                setTemp((prev) => {
                  try {
                    return {
                      ...prev,
                      onSendPressed: async (
                        pin: Pin,
                        photo: CameraCapturedPicture,
                        message: string,
                        allPhotosData?: {
                          photo: SelectedMediaItem;
                          pin?: Pin;
                          message: string;
                          voiceFileUri?: string;
                          voiceDurationMillis?: number;
                        }[],
                        voiceFileUri?: string,
                        voiceDurationMillis?: number,
                      ) => {
                        router.back();
                        if (allPhotosData && allPhotosData.length > 0) {
                          const galleryId = `gallery_${Date.now()}_${Math.random()
                            .toString(16)
                            .slice(2)}`;

                          try {
                            const uploadPromises = allPhotosData.map(
                              (itemData) => {
                                const isVideo =
                                  itemData.photo.mediaType === "video";
                                const hasCaption =
                                  !!itemData.message || !!itemData.pin;

                                if (isVideo) {
                                  return uploadSingleVideo(
                                    itemData.photo,
                                    itemData.message || undefined,
                                    hasCaption ? undefined : galleryId,
                                  );
                                }
                                return uploadSinglePhoto(
                                  itemData.photo,
                                  itemData.pin,
                                  itemData.message,
                                  hasCaption ? undefined : galleryId,
                                  itemData.voiceFileUri,
                                  itemData.voiceDurationMillis,
                                );
                              },
                            );

                            await Promise.all(uploadPromises);
                          } catch (error) {
                            Logger.error(
                              "[Channel] Failed to upload media in multi-photo mode",
                              error,
                            );
                          }
                        } else {
                          // Single photo mode
                          setPin(pin);
                          setPhoto(photo);
                          setMessagePhoto(message);
                          setVoiceFileUri(voiceFileUri);
                          setVoiceDurationMillis(voiceDurationMillis);
                        }
                      },
                    };
                  } finally {
                    setTimeout(() => {
                      resolve(undefined);
                    }, 0);
                  }
                }),
              );
              router.push({
                pathname: "/project/[id]/take-photo",
                params: { id: channel.url, fromChannel: "true" },
              });

              return;
            } else if (type === "choose_photo") {
              const ImagePicker = require("expo-image-picker");
              setIsLoadingFromPhotoLibrary(true);
              try {
                const isMultiImageEnabled = getFeatureFlag(
                  "ENABLE_UPLOAD_MULTI_IMAGE_FLOW",
                );
                const result = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: isMultiImageEnabled
                    ? ["images", "videos"]
                    : ImagePicker.MediaTypeOptions.Images,
                  quality: Platform.OS === "ios" ? 0.05 : 0.3,
                  base64: !isMultiImageEnabled,
                  allowsEditing: false,
                  allowsMultipleSelection: isMultiImageEnabled,
                  selectionLimit: isMultiImageEnabled ? 10 : 1,
                });
                if (result.canceled || !result.assets?.length) {
                  setIsLoadingFromPhotoLibrary(false);
                  return;
                }
                const selectedMedias: SelectedMediaItem[] = result.assets.map(
                  (asset: any) => ({
                    uri: asset.uri,
                    width: asset.width,
                    height: asset.height,
                    base64: asset.base64,
                    mediaType:
                      asset.type === "video"
                        ? ("video" as const)
                        : ("photo" as const),
                    duration: asset.duration,
                  }),
                );
                setChannel({
                  id: id as string,
                  idFromNotiffication: null,
                  isCreateModalOpen: false,
                });
                await new Promise((resolve) =>
                  setTemp((prev) => {
                    try {
                      return {
                        ...prev,
                        selectedPhotos: selectedMedias,
                        currentPhotoIndex: 0,
                        onSendPressed: async (
                          pin: Pin,
                          photo: CameraCapturedPicture,
                          message: string,
                          allPhotosData?: {
                            photo: SelectedMediaItem;
                            pin?: Pin;
                            message: string;
                            voiceFileUri?: string;
                            voiceDurationMillis?: number;
                          }[],
                          voiceFileUri?: string,
                          voiceDurationMillis?: number,
                        ) => {
                          router.back();
                          if (allPhotosData && allPhotosData.length > 0) {
                            const galleryId = `gallery_${Date.now()}_${Math.random().toString(16).slice(2)}`;

                            const galleryItems = allPhotosData.filter(
                              (pd) => !pd.message && !pd.pin,
                            );
                            const individualItems = allPhotosData.filter(
                              (pd) => pd.message || pd.pin,
                            );

                            const galleryPhotos = galleryItems
                              .filter((pd) => pd.photo.mediaType !== "video")
                              .map((pd) => pd.photo);
                            const galleryVideos = galleryItems.filter(
                              (pd) => pd.photo.mediaType === "video",
                            );

                            if (galleryPhotos.length > 0) {
                              try {
                                await uploadGalleryPhotos(
                                  galleryPhotos,
                                  galleryId,
                                );
                              } catch (error) {
                                Logger.error(
                                  "[Channel] Cloudflare gallery upload failed",
                                  error instanceof Error
                                    ? error
                                    : new Error(String(error)),
                                );
                              }
                            }

                            for (const gVideo of galleryVideos) {
                              try {
                                await uploadSingleVideo(
                                  gVideo.photo,
                                  undefined,
                                  galleryId,
                                );
                              } catch (error) {
                                Logger.error(
                                  "[Channel] Failed to upload gallery video",
                                  error,
                                );
                              }
                            }

                            for (const item of individualItems) {
                              try {
                                if (item.photo.mediaType === "video") {
                                  await uploadSingleVideo(
                                    item.photo,
                                    item.message,
                                  );
                                } else {
                                  await uploadSinglePhoto(
                                    item.photo,
                                    item.pin,
                                    item.message,
                                    undefined,
                                    item.voiceFileUri,
                                    item.voiceDurationMillis,
                                  );
                                }
                              } catch (error) {
                                Logger.error(
                                  "[Channel] Failed to upload media in multi-photo mode",
                                  error,
                                );
                              }
                            }
                          } else {
                            // Single photo mode
                            setPin(pin);
                            setPhoto(photo);
                            setMessagePhoto(message);
                            setVoiceFileUri(voiceFileUri);
                            setVoiceDurationMillis(voiceDurationMillis);
                          }
                        },
                      };
                    } finally {
                      setTimeout(() => {
                        resolve(undefined);
                      }, 0);
                    }
                  }),
                );
                router.push({
                  pathname: "/project/[id]/take-photo",
                  params: {
                    id: channel.url,
                    fromChannel: "true",
                    fromLibrary: "true",
                  },
                });
                setIsLoadingFromPhotoLibrary(false);
              } catch (error) {
                setIsLoadingFromPhotoLibrary(false);
                Logger.error(
                  "[Channel] Failed to pick image from library",
                  error,
                );
                showToast(
                  t("channel.imagePickerFailed") || "Failed to pick image",
                  3000,
                  "error",
                );
              }

              return;
            } else if (type === "create_todo") {
              setChannel({
                id: id as string,
                idFromNotiffication: null,
                isCreateModalOpen: false,
              });

              // FIXED: Changed from storing function to string identifier
              // Functions cannot be JSON-serialized in MMKV (tempAtom persistence)
              // This prevents app crashes on restart when temp state is restored
              // See: recoil/tempState.ts - uses JSON.stringify() on line 29
              setTemp({
                ...temp,
                onNextPressAction: "goBack",
              });
              router.push({
                pathname: "/create-edit-todo",
                params: {},
              });
            }
          }}
          onPressHeaderRight={() => {
            router.navigate({
              pathname: "/channel/[id]/setting",
              params: { id: channelUrl },
            });
          }}
          onPressReplyMessageInThread={(message, startingPoint) => {
            const serializedMessage = message.serialize();
            setMessage({
              value: message.message,
              serialized: serializedMessage,
            });
            router.navigate({
              pathname: "/channel/[id]/thread",
              params: { id: channelUrl, startingPoint: startingPoint },
            });
          }}
        />
      </AnimatedKeyboardAvoidingView>
      {!!fileMessage &&
        (getFileType(fileMessage.type || "") === "image" ||
        (getFileType(fileMessage.type || "") === "video" &&
          galleryImages.length > 0) ? (
          (() => {
            const fileMessageData = fileMessage.data
              ? (jsonParseWithFallback(fileMessage.data, {}) as Record<
                  string,
                  unknown
                >)
              : {};
            const fileMediaType =
              getFileType(fileMessage.type || "") === "video"
                ? ("video" as const)
                : ("image" as const);
            return (
              <CustomImagePreviewModal
                imageUri={fileMessage.url}
                mediaType={fileMediaType}
                senderName={fileMessage.sender?.nickname || "Unknown"}
                timestamp={fileMessage.createdAt}
                pin={fileMessageData.pin as Pin | undefined}
                imageObjectKey={
                  (fileMessageData.object_key ??
                    fileMessageData.s3ObjectKey) as string | undefined
                }
                onPinPress={() => {
                  setFileMessage(null);
                  setPinFileMessage(fileMessage);
                }}
                onClose={() => {
                  setFileMessage(null);
                  setGalleryImages([]);
                  setGalleryVideoUrls([]);
                  setGalleryPlaybackUrls({});
                }}
                fileMessage={fileMessage}
                channel={channel}
                onMessageUpdated={(updatedMessage) => {
                  setFileMessage(updatedMessage);
                }}
                galleryImages={galleryImages}
                galleryVideoUrls={galleryVideoUrls}
                galleryPlaybackUrls={galleryPlaybackUrls}
              />
            );
          })()
        ) : (
          <Modal
            visible
            transparent
            animationType="slide"
            pointerEvents="box-none"
          >
            <FileViewer
              headerShown
              minZoom={0.2}
              deleteMessage={deleteMessageRef.current}
              fileMessage={fileMessage as FileMessage}
              onClose={() => {
                setFileMessage(null);
              }}
            />
          </Modal>
        ))}
      {!!pinFileMessage && (
        <Modal visible animationType="slide">
          <PinFileMessagePreviewer
            fileMessage={pinFileMessage}
            onClose={() => setPinFileMessage(null)}
          />
        </Modal>
      )}
      {(isUploadingAttachment ||
        isTransitioningTask ||
        isLoadingAppVersions ||
        isBlockingSitewalkCompression ||
        isLoadingFromPhotoLibrary) && <LoadingIndicator mode="light" overlay />}
    </>
  );
}
