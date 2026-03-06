import type { Keyplan, Pin } from "@/api/keyplans";
import type { Issue, IssueFields } from "@/api/task";
import {
  createTask,
  deleteAttachment,
  deleteTask,
  getAttachmentUrl,
  getTaskById,
  isAttachmentTooLargeError,
  isTaskDone,
  TASK_ATTACHMENT_MAX_SIZE_MB,
  updateTask,
  uploadAttachment,
} from "@/api/task";
import BottomSheet from "@/components/BottomSheet";
import Card from "@/components/Card";
import ConstructionMap from "@/components/ConstructionMap";
import Container from "@/components/Container";
import ExpandableCard from "@/components/ExpandableCard";
import Input from "@/components/Input";
import LoadingIndicator from "@/components/LoadingIndicator";
import OverlayBlurView from "@/components/OverlayBlurView";
import RouteGuard from "@/components/RouteGuard";
import SquareAvatar from "@/components/SquareAvatar";
import Tag from "@/components/Tag";
import TaskAttachmentsSection from "@/components/Task/TaskAttachmentsSection";
import { useToast } from "@/components/ToastProvider";
import { Box } from "@/components/ui/box";
import { Center } from "@/components/ui/center";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { CircleIcon, CloseIcon, Icon, SearchIcon } from "@/components/ui/icon";
import { InputField, Input as InputGS, InputSlot } from "@/components/ui/input";
import {
  Radio,
  RadioGroup,
  RadioIcon,
  RadioIndicator,
} from "@/components/ui/radio";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { JIRA_COMPLETION_IMAGE_NAME, toCamelCase } from "@/constants/token";
import useGetKeyplan from "@/hooks/react-query/useGetKeyplan";
import { GET_TASKS_BY_JQL_KEY } from "@/hooks/react-query/useGetTaskByJQL";
import {
  useCreatePin,
  useGetPinsByTaskId,
  useUpdatePin,
} from "@/hooks/react-query/usePinQuery";
import type { User as ExternalUser } from "@/hooks/useGetUsers";
import useTaskAttachments, {
  isImageMimeType,
  type ExistingTaskAttachment,
} from "@/hooks/useTaskAttachments";
import { projectState } from "@/recoil/projectState";
import { taskSuggestionCallbackState } from "@/recoil/taskSuggestionCallbackState";
import { tempAtom } from "@/recoil/tempState";
import { EvilIcons, Ionicons } from "@expo/vector-icons";
// import { BottomSheetSectionList as SectionList } from "@gorhom/bottom-sheet";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useNavigation, usePreventRemove } from "@react-navigation/native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import classNames from "classnames";
import { addDays, endOfWeek, format } from "date-fns";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { useFormik } from "formik";
import {
  ArrowRightFromLine,
  Calendar,
  CalendarCheck,
  CalendarCheck2,
  CalendarDays,
  Camera,
  CameraIcon,
  Check,
  CheckCircleIcon,
  ChevronLeft,
  ChevronRightIcon,
  CircleStop,
  EditIcon,
  EllipsisVertical,
  House,
  Info,
  MapPin,
  TagIcon,
  TrashIcon,
  UserRound,
  UserRoundCheck,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Dimensions,
  FlatList,
  Modal,
  Platform,
  SectionList,
  StyleSheet,
  TextInput,
  TouchableOpacity,
} from "react-native";
import { useAuth0 } from "react-native-auth0";
import { ScrollView } from "react-native-gesture-handler";
import Pdf from "react-native-pdf";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilState, useRecoilValue } from "recoil";
import * as yup from "yup";

import Logger from "@/api/Logger";
import CustomAvatar from "@/components/CustomAvatar";
import CustomCheckBox from "@/components/CustomCheckBox";
import DatePreview from "@/components/DatePreview";
import PopoverInput from "@/components/PopoverInput";
import { Divider } from "@/components/ui/divider";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { useGetJiraCustomField } from "@/hooks/react-query/useGetJiraCustomField";
import useGetProjectsPaginated from "@/hooks/react-query/useGetProjectsPaginated";
import useGetUsers from "@/hooks/useGetUsers";
import useTaskCompletionHelpers from "@/hooks/useTaskCompletionHelpers";
import { ZoomableImageView } from "@/local_packages/uikit-react-native/src/components/FileViewer/FileViewerContent";
import { loadedProjectsState } from "@/recoil/projectState";
import { isAdmin, isSuperAdmin } from "@/utils/roles";
import {
  makeGetTaskExternalAssigneeCustomField,
  makeGetTaskExternalReporterCustomField,
} from "@/utils/tasks";
import randomColor from "randomcolor";
import { ThumbnailSelector } from "./search";

const DATE_FORMAT = "yyyy-MM-dd";
const TODAY_DATE = format(new Date(), DATE_FORMAT);
const TOMORROW_DATE = format(addDays(new Date(), 1), DATE_FORMAT);
const THIS_WEEK_DATE = format(
  endOfWeek(new Date(), { weekStartsOn: 1 }),
  DATE_FORMAT,
);
const formatAttachmentSizeMb = (bytes?: number): string | undefined =>
  typeof bytes === "number" ? (bytes / (1024 * 1024)).toFixed(2) : undefined;

interface EditTaskSnapshot {
  title: string;
  assigneeId: string | null;
  dueDate: string | null;
  tags: string[];
  locationKey: string | null;
  keyplanId: string | null;
  existingAttachmentIds: string[];
  pendingAttachmentIds: string[];
}

type TaskPinLocation = Partial<Pin> & {
  x?: number;
  y?: number;
  miscellaneous?: {
    x?: number;
    y?: number;
  };
};

const getLocationKey = (pin?: TaskPinLocation | null): string | null => {
  if (
    !pin ||
    typeof pin.x !== "number" ||
    Number.isNaN(pin.x) ||
    typeof pin.y !== "number" ||
    Number.isNaN(pin.y)
  ) {
    return null;
  }
  return `${pin.x}:${pin.y}`;
};

const getEditableAttachmentIds = (
  attachments: { id: string; filename: string }[] = [],
): string[] =>
  attachments
    .filter(
      ({ filename }) =>
        filename !== JIRA_COMPLETION_IMAGE_NAME &&
        filename !== "completion-image",
    )
    .map(({ id }) => id)
    .sort();

const serializeEditTaskSnapshot = (snapshot: EditTaskSnapshot): string =>
  JSON.stringify(snapshot);

export const LIST_TAGS = [
  "Demolition",
  "Millwork",
  "Mansory",
  "SitePreparation",
];

const getTagColor = (tag: string) => {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) {
    const char = tag.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return randomColor({ seed: Math.abs(hash) });
};

const AddTagModal = ({
  visible,
  tags,
  onChangeTags,
  onClose,
}: {
  visible: boolean;
  tags: string[];
  onChangeTags: (tags: string[]) => void;
  onClose: () => void;
}) => {
  const { t } = useTranslation("project");
  const { t: tCommon } = useTranslation("common");
  const { width, height } = Dimensions.get("window");
  const insets = useSafeAreaInsets();
  const [searchText, setSearchText] = useState("");

  const allAvailableTags = Array.from(new Set([...tags, ...LIST_TAGS]));

  const filteredTags = searchText
    ? allAvailableTags.filter((tag) =>
        tag.toLowerCase().includes(searchText.toLowerCase()),
      )
    : allAvailableTags;

  const hasNoSearchResults = searchText && filteredTags.length === 0;

  const createNewTagFromSearch = () => {
    if (searchText.trim()) {
      const newTag = toCamelCase(searchText.trim());
      LIST_TAGS.push(newTag);
      onChangeTags([...tags, newTag]);
      setSearchText("");
    }
  };

  const handleClickNext = () => {
    if (hasNoSearchResults) {
      createNewTagFromSearch();
    } else {
      onClose();
    }
  };

  useEffect(() => {
    setSearchText("");
  }, [visible]);

  if (!visible) {
    return null;
  }

  const renderModal = () => (
    <>
      <Container className="w-full">
        <HStack className="justify-between pb-4">
          <TouchableOpacity onPress={onClose}>
            <Text className="color-blue-500" size="lg">
              {tCommon("actions.back")}
            </Text>
          </TouchableOpacity>
          <Heading size="lg" className="color-black font-medium">
            {t("task.category")}
          </Heading>
          <TouchableOpacity onPress={handleClickNext}>
            <Text size="lg" className="color-blue-500">
              {tCommon("actions.next")}
            </Text>
          </TouchableOpacity>
        </HStack>
      </Container>
      <Container className="w-full">
        <Box className="pb-4">
          <Input
            placeholder={t("search.placeholder")}
            icon={SearchIcon}
            fieldProps={{
              onChangeText: (text) => {
                setSearchText(text);
              },
              value: searchText,
              onSubmitEditing: () => {
                if (hasNoSearchResults) {
                  createNewTagFromSearch();
                }
              },
            }}
          />
        </Box>
      </Container>
      <Divider />
      <Container className="w-full min-h-[60]">
        <HStack className="py-4 gap-2 flex-wrap">
          {tags.map((tag) => (
            <TouchableOpacity key={tag}>
              <Tag color={getTagColor(tag)}>{tag}</Tag>
            </TouchableOpacity>
          ))}
        </HStack>
      </Container>
      <Divider />
      <ScrollView>
        {hasNoSearchResults ? (
          <HStack className="items-center p-4 flex flex-row gap-2 flex-wrap">
            <Text>{t("task.createTag")}</Text>
            <TextInput
              value={searchText}
              onChangeText={(text) => {
                setSearchText(text);
              }}
              onSubmitEditing={() => {
                createNewTagFromSearch();
              }}
              className="border px-3 pt-1 pb-2 min-w-[104] rounded-full max-w-[100%]"
              numberOfLines={1}
              style={{ borderColor: getTagColor(searchText) }}
            />
          </HStack>
        ) : (
          filteredTags.sort().map((name) => {
            const isTagSelected = tags.includes(name);
            return (
              <VStack key={name} className="pl-4 py-4 gap-4">
                <TouchableOpacity
                  className="w-full flex flex-row items-center justify-between pr-4"
                  onPress={() => {
                    onChangeTags(
                      !isTagSelected
                        ? tags.concat([name])
                        : tags.filter((tag) => tag !== name),
                    );
                  }}
                >
                  <Text>{name}</Text>
                  <Box
                    className={classNames({
                      "w-[20] h-[20] flex items-center justify-center rounded-full": true,
                      "border-border-700 border": !isTagSelected,
                      "bg-info-500": isTagSelected,
                    })}
                  >
                    {tags.includes(name) && <Check color="white" size={18} />}
                  </Box>
                </TouchableOpacity>
                <Divider />
              </VStack>
            );
          })
        )}
      </ScrollView>
    </>
  );

  return (
    <Modal animationType="slide" style={{ width, height }}>
      <Box style={{ width, height: height, paddingTop: insets.top }}>
        {renderModal()}
      </Box>
    </Modal>
  );
};

const CreateTodo = ({
  taskId: taskIdProp,
  summary: summaryProp,
  assignee: assigneeProp,
  duedate: duedateProp,
  hideHeader = false,
  onClose,
}: {
  taskId?: string;
  summary?: string;
  assignee?: any;
  duedate?: string;
  hideHeader?: boolean;
  onClose?: () => void;
} = {}) => {
  const { t } = useTranslation("project");
  const { t: tErrors } = useTranslation("errors");
  const { t: tCommon } = useTranslation("common");
  const { show: showToast } = useToast();
  const navigation = useNavigation();
  const { data: keyplansData, isLoading: isKeyplansLoading } = useGetKeyplan();
  const [isPickingDate, toggleDatePicker] = useState(false);
  const [isPickingAssignee, toggleAssigneePicker] = useState(false);
  const [isPickingLocation, toggleLocationPicker] = useState(false);
  const [location, setLocation] = useState<TaskPinLocation | null>(null);
  const queryClient = useQueryClient();
  const [project, setProject] = useRecoilState(projectState);
  const { users } = useGetUsers(project?.jiraProjectId || "");
  const params = useLocalSearchParams();
  const taskId = taskIdProp || (params.taskId as string);
  const summary = summaryProp || (params.summary as string);
  const assignee = assigneeProp || (params.assignee as any);
  const duedate = duedateProp || (params.duedate as string);
  const chatImageUrl = params.chatImageUrl as string | undefined;
  const [selectedKeyplan, setSelectedKeyplan] = useState<Keyplan | null>(null);
  const { user: auth0User } = useAuth0();
  const { data: user, isLoading: isCurrentUserLoading } = useGetCurrentUser();

  // Use loaded projects from Recoil + paginated query for loading more if needed
  const loadedProjects = useRecoilValue(loadedProjectsState);
  const {
    data: projectsPaginatedData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useGetProjectsPaginated();

  const projects = useMemo(() => {
    const paginatedProjects =
      projectsPaginatedData?.pages?.flatMap((page) => page.projects) ?? [];
    const allProjects = [...loadedProjects.projects, ...paginatedProjects];
    const seen = new Set<string>();
    return allProjects.filter((project) => {
      if (seen.has(project.id)) return false;
      seen.add(project.id);
      return true;
    });
  }, [loadedProjects.projects, projectsPaginatedData?.pages]);

  const handleLoadMoreProjects = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const createPinMutation = useCreatePin();
  const updatePinMutation = useUpdatePin();
  const { data: taskPinsData } = useGetPinsByTaskId(taskId as string);
  const insets = useSafeAreaInsets();
  const [userQuery, setUserQuery] = useState<string>();
  const [task, setTask] = useState<Issue | null>(null);
  const [isTaskLoading, setIsTaskLoading] = useState<boolean>(!!taskId);
  const [isSavingTaskSuggestion, setIsSavingTaskSuggestion] = useState(false);
  const [isAttachmentStripDragging, setIsAttachmentStripDragging] =
    useState(false);
  const [initialEditSnapshot, setInitialEditSnapshot] = useState<string | null>(
    null,
  );
  const [allowDiscardNavigation, setAllowDiscardNavigation] = useState(false);
  const [isCategoryModalVisible, showCategoryModal] = useState<boolean>(false);
  const { data: jiraCustomField, isLoading: isJiraCustomFieldLoading } =
    useGetJiraCustomField(project?.jiraProjectId || "");
  const {
    transitionTaskMutation,
    openImagePicker: openCompletionPhotoPicker,
    isTransitioningTask,
  } = useTaskCompletionHelpers(true, taskId as string);
  const [isMoreOptionsVisible, setIsMoreOptionsVisible] = useState(false);
  const getTaskExternalAssigneeCustomField = useMemo(
    () => makeGetTaskExternalAssigneeCustomField(jiraCustomField),
    [jiraCustomField],
  );
  const getTaskExternalReporterCustomField = useMemo(
    () => makeGetTaskExternalReporterCustomField(jiraCustomField),
    [jiraCustomField],
  );
  const canEditTask = taskId
    ? isAdmin(auth0User!.role) ||
      isSuperAdmin(auth0User!.role) ||
      getTaskExternalAssigneeCustomField(task).includes(user?.user_uuid) ||
      getTaskExternalReporterCustomField(task).includes(user?.user_uuid)
    : true;
  const currentUser = users.find((userData) => userData.id === user?.user_uuid);
  const externalUpdater = users.find((user) =>
    task?.fields[jiraCustomField?.externalUpdaterUserId as string]?.includes(
      user.id,
    ),
  );
  const externalReporter = taskId
    ? users.find((user) =>
        getTaskExternalReporterCustomField(task).includes(user.id),
      )
    : currentUser;

  const canDeleteTask =
    isAdmin(auth0User!.role) ||
    isSuperAdmin(auth0User!.role) ||
    getTaskExternalAssigneeCustomField(task).includes(user?.user_uuid) ||
    getTaskExternalReporterCustomField(task).includes(user?.user_uuid);
  const {
    pendingAttachments,
    setPendingAttachments,
    attachmentsMarkedForDeletion,
    setAttachmentsMarkedForDeletion,
    taskAttachments,
    attachmentThumbnailMap,
    isAttachmentPreviewLoading,
    selectedImage,
    setSelectedImage,
    selectedVideoUri,
    setSelectedVideoUri,
    selectedPdfUri,
    setSelectedPdfUri,
    appendPendingAttachments,
    pickPhotoAttachments,
    pickFileAttachments,
    handleRemoveAttachment,
    openAttachmentPreview,
  } = useTaskAttachments({
    canEditTask,
    chatImageUrl,
    task,
    setTask,
    t,
    tCommon,
  });

  const {
    mutateAsync: uploadAttachmentMutation,
    isPending: isUploadingAttachment,
  } = useMutation({
    mutationFn: uploadAttachment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [GET_TASKS_BY_JQL_KEY] });
    },
    onError: () => {
      alert(t("task.uploadAttachmentError"));
    },
  });
  const { mutateAsync: createTaskMutation, isPending: isCreatingTask } =
    useMutation({
      mutationFn: createTask,
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: [GET_TASKS_BY_JQL_KEY] });
      },
      onError: () => {
        alert(t("task.createTaskError"));
      },
    });
  const { mutateAsync: updateTaskMutation, isPending: isUpdatingTask } =
    useMutation({
      mutationFn: (task: IssueFields) => updateTask(task, taskId as string),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: [GET_TASKS_BY_JQL_KEY] });
      },
      onError: () => {
        alert(t("task.updateTaskError"));
      },
    });
  const { mutateAsync: deleteTaskAsync, status } = useMutation({
    mutationFn: (id: string) => deleteTask(id),
    onSuccess(_data: string, idDeleted) {
      router.back();
      queryClient.invalidateQueries({ queryKey: [GET_TASKS_BY_JQL_KEY] });
      queryClient.invalidateQueries({ queryKey: ["getTasksByJql", idDeleted] });
    },
    onError(error) {
      const axiosError = error as AxiosError<{
        errorMessages?: string[];
      }>;
      const serverMessage = axiosError.response?.data?.errorMessages?.[0];

      Alert.alert(
        t("task.deleteTaskError", {
          defaultValue: "Failed to delete task",
        }),
        serverMessage,
      );
    },
  });
  const {
    mutateAsync: deleteAttachmentMutation,
    isPending: isDeletingAttachment,
  } = useMutation({
    mutationFn: (attachmentId: string) => deleteAttachment(attachmentId),
    onSuccess: (_data, attachmentId) => {
      setTask((prevTask) => {
        if (!prevTask?.fields?.attachment) return prevTask;

        return {
          ...prevTask,
          fields: {
            ...prevTask.fields,
            attachment: prevTask.fields.attachment.filter(
              (attachment) => attachment.id !== attachmentId,
            ),
          },
        };
      });
      queryClient.invalidateQueries({ queryKey: [GET_TASKS_BY_JQL_KEY] });
    },
    onError: (error) => {
      Logger.error("Failed to delete attachment", error);
    },
  });
  const [temp, setTemp] = useRecoilState(tempAtom);
  const [taskSuggestionCallback, setTaskSuggestionCallback] = useRecoilState(
    taskSuggestionCallbackState,
  );
  const isUserComeFromChat = temp?.onNextPressAction;
  const { data: completionAttachmentUrl } = useQuery({
    queryKey: ["getCompletionAttachmentContent", task?.id],
    queryFn: async () => {
      try {
        if (!task?.fields?.attachment) return "";

        const completionImage = task.fields.attachment.find(
          ({ mimeType, filename }) =>
            mimeType.startsWith("image/") &&
            filename === JIRA_COMPLETION_IMAGE_NAME,
        );
        return completionImage
          ? await getAttachmentUrl(
              completionImage.content,
              completionImage.mimeType,
            )
          : "";
      } catch (error) {
        Logger.log(error);
        return "";
      }
    },
    enabled: !!task?.fields?.attachment?.length,
    staleTime: 0,
  });

  const formik = useFormik<{
    title: string;
    assignee: ExternalUser | undefined;
    dueDate: string | undefined;
    project: string;
    tags: string[];
  }>({
    initialValues: {
      title: (summary as string) || "",
      assignee: (assignee as unknown as ExternalUser) || undefined,
      dueDate: (duedate as string) || undefined,
      project: project?.jiraProjectId || "",
      tags: [],
    },
    validateOnChange: true,
    onSubmit: async (values) => {
      const FIELD_MAP = jiraCustomField as any;
      const taskPayload = {
        [FIELD_MAP.externalAssigneeUserId]: values?.assignee?.id
          ? `external_assignee:${values.assignee.id}`
          : null,
        [FIELD_MAP.externalUpdaterUserId]: `external_updater:${user?.user_uuid}`,
        summary: values.title,
        duedate: values.dueDate || null,
        project: {
          id: project?.jiraProjectId,
        },
        issuetype: {
          id: FIELD_MAP.taskIssueType,
        },
        [FIELD_MAP.keyplanId]: selectedKeyplan?.id, // keyplan id
        labels: values.tags,
      };

      if (!taskId) {
        taskPayload[FIELD_MAP.externalReporterUserId] =
          `external_reporter:${user?.user_uuid}`;
      }

      if (isUserComeFromChat && Object.keys(formik.errors).length === 0) {
        const firstImageAttachment = pendingAttachments.find((attachment) =>
          isImageMimeType(attachment.mimeType),
        );

        // Execute the action based on the string identifier
        if (temp.onNextPressAction === "goBack") {
          router.back();
        } else if (temp.onNextPressAction === "clearTemp") {
          setTemp({});
        }

        setTemp({
          ...temp,
          task: taskPayload,
          taskImage: firstImageAttachment
            ? ({
                uri: firstImageAttachment.uri,
                fileName: firstImageAttachment.fileName,
                mimeType: firstImageAttachment.mimeType,
                type: "image",
              } as any)
            : undefined,
          location,
          keyplanId: selectedKeyplan?.id,
          onNextPressAction: undefined,
        });

        return;
      }

      try {
        setAllowDiscardNavigation(false);
        let response: Issue | null = null;

        // Call task suggestion callback if exists (from TaskSuggestion component)
        // This handles both creating new tasks and editing existing task suggestions
        if (taskSuggestionCallback?.createTask) {
          setIsSavingTaskSuggestion(true);
          try {
            // Pass the updated task from form values to the callback
            // The callback (createTaskSuggestion) will handle both create and update
            response = await taskSuggestionCallback.createTask(taskPayload);
            if (!response) {
              throw new Error("Task creation callback returned null");
            }
          } catch (error) {
            Logger.error("Error calling task suggestion callback", error);
            showToast(
              taskId ? t("task.updateTaskError") : t("task.createTaskError"),
              3000,
              "error",
            );
            return;
          } finally {
            setIsSavingTaskSuggestion(false);
            setTaskSuggestionCallback(null);
          }
        } else {
          response = (await (taskId ? updateTaskMutation : createTaskMutation)(
            taskPayload as any,
          )) as Issue;
        }

        const issueId = taskId ?? response?.id;
        let hasAttachmentOperationError = false;
        if (issueId && pendingAttachments.length) {
          const failedUploads: { id: string; label: string; reason: string }[] =
            [];
          const uploadedIds: string[] = [];

          for (const attachment of pendingAttachments) {
            try {
              await uploadAttachmentMutation({
                file: {
                  uri: attachment.uri,
                  fileName: attachment.fileName,
                  mimeType: attachment.mimeType,
                  type: attachment.mimeType,
                  size: attachment.sizeBytes,
                } as any,
                issueId: issueId as string,
              });
              uploadedIds.push(attachment.id);
            } catch (error) {
              const axiosError = error as AxiosError<{
                errorMessages?: string[];
                errors?: Record<string, string>;
              }>;
              const fileSize = formatAttachmentSizeMb(attachment.sizeBytes);
              let reason =
                axiosError.response?.data?.errorMessages?.[0] ||
                Object.values(axiosError.response?.data?.errors || {})[0] ||
                t("task.uploadAttachmentError");

              if (isAttachmentTooLargeError(error)) {
                reason = t("task.attachmentTooLargeUpload", {
                  defaultValue: fileSize
                    ? `${attachment.fileName} is ${fileSize} MB and exceeds the ${TASK_ATTACHMENT_MAX_SIZE_MB} MB limit.`
                    : `${attachment.fileName} exceeds the ${TASK_ATTACHMENT_MAX_SIZE_MB} MB limit.`,
                });
              } else if (axiosError.response?.status === 413) {
                reason = t("task.attachmentTooLargeServer", {
                  defaultValue: `Attachment is too large. Keep it under ${TASK_ATTACHMENT_MAX_SIZE_MB} MB.`,
                });
              }

              failedUploads.push({
                id: attachment.id,
                label: attachment.fileName,
                reason,
              });
            }
          }

          if (uploadedIds.length) {
            setPendingAttachments((prev) =>
              prev.filter((attachment) => !uploadedIds.includes(attachment.id)),
            );
          }

          if (failedUploads.length) {
            hasAttachmentOperationError = true;
            const detail = failedUploads
              .map(({ label, reason }) => `${label}: ${reason}`)
              .join("\n");
            Alert.alert(
              t("task.uploadAttachmentError"),
              detail || t("task.uploadAttachmentError"),
            );
          }
        }

        if (issueId && attachmentsMarkedForDeletion.length) {
          const failedDeletions: {
            attachment: ExistingTaskAttachment;
            reason: string;
          }[] = [];

          for (const attachment of attachmentsMarkedForDeletion) {
            try {
              await deleteAttachmentMutation(attachment.id);
            } catch (error) {
              const axiosError = error as AxiosError<{
                errorMessages?: string[];
                errors?: Record<string, string>;
              }>;
              const reason =
                axiosError.response?.data?.errorMessages?.[0] ||
                Object.values(axiosError.response?.data?.errors || {})[0] ||
                t("task.deleteAttachmentError", {
                  defaultValue: "Failed to delete attachment.",
                });

              failedDeletions.push({
                attachment,
                reason,
              });
            }
          }

          setAttachmentsMarkedForDeletion([]);

          if (failedDeletions.length) {
            hasAttachmentOperationError = true;
            setTask((prevTask) => {
              if (!prevTask?.fields?.attachment) {
                return prevTask;
              }

              const existingIds = new Set(
                prevTask.fields.attachment.map((attachment) => attachment.id),
              );
              const restoredAttachments = failedDeletions
                .map(({ attachment }) => attachment)
                .filter((attachment) => !existingIds.has(attachment.id));

              if (!restoredAttachments.length) {
                return prevTask;
              }

              return {
                ...prevTask,
                fields: {
                  ...prevTask.fields,
                  attachment: [
                    ...prevTask.fields.attachment,
                    ...restoredAttachments,
                  ],
                },
              };
            });
            const detail = failedDeletions
              .map(
                ({ attachment, reason }) => `${attachment.filename}: ${reason}`,
              )
              .join("\n");
            Alert.alert(
              t("task.deleteAttachmentError", {
                defaultValue: "Failed to delete attachment.",
              }),
              detail ||
                t("task.deleteAttachmentError", {
                  defaultValue: "Failed to delete attachment.",
                }),
            );
          }
        }

        const locationX = location?.x;
        const locationY = location?.y;
        const hasLocationCoordinates =
          typeof locationX === "number" && typeof locationY === "number";
        if (hasLocationCoordinates && selectedKeyplan?.id) {
          // Check if we're updating an existing pin or creating a new one
          const existingPin = taskPinsData?.[0];

          if (existingPin && taskId) {
            // Update existing pin
            await updatePinMutation.mutateAsync({
              pinId: existingPin.id!,
              miscellaneous: {
                x: locationX,
                y: locationY,
              },
            });
          } else {
            // Create new pin
            const pinTaskId = taskId ?? response?.id;
            if (pinTaskId) {
              await createPinMutation.mutateAsync({
                coordinate: location as any,
                taskId: pinTaskId as string,
                keyplanId: selectedKeyplan.id,
              });
            }
          }
        }

        showToast(
          t("tasks.taskSavedSuccessfully", {
            defaultValue: t("tasks.taskUpdatedSuccessfully"),
          }),
        );
        if (!taskId && issueId) {
          router.replace({
            pathname: "/create-edit-todo",
            params: {
              taskId: issueId,
            },
          });
          return;
        }

        if (taskId && !hasAttachmentOperationError) {
          const removedAttachmentIds = new Set(
            attachmentsMarkedForDeletion.map(({ id }) => id),
          );
          const existingAttachmentsAfterSave = (
            task?.fields?.attachment || []
          ).filter((attachment) => !removedAttachmentIds.has(attachment.id));

          setInitialEditSnapshot(
            serializeEditTaskSnapshot({
              title: values.title.trim(),
              assigneeId: values.assignee?.id ?? null,
              dueDate: values.dueDate || null,
              tags: [...values.tags].sort(),
              locationKey: getLocationKey(location),
              keyplanId: selectedKeyplan?.id ?? null,
              existingAttachmentIds: getEditableAttachmentIds(
                existingAttachmentsAfterSave as {
                  id: string;
                  filename: string;
                }[],
              ),
              pendingAttachmentIds: [],
            }),
          );
        }
      } catch (error) {
        Logger.error("Task save failed", error);
        showToast(
          taskId ? t("task.updateTaskError") : t("task.createTaskError"),
          3000,
          "error",
        );
      } finally {
        queryClient.invalidateQueries({ queryKey: [GET_TASKS_BY_JQL_KEY] });
      }
    },
    validationSchema: yup.object().shape({
      title: yup
        .string()
        .max(100, ({ value }) =>
          tErrors("task.titleMaxLength", {
            current: value?.length || 0,
            max: 100,
          }),
        )
        .required(tErrors("task.titleRequired")),
      // description: yup.string().required("Description is required"),
      project: yup.string().required(tErrors("task.projectRequired")),
    }),
  });
  const { setValues: setFormValues } = formik;
  const { tags } = formik.values;

  const showDiscardAlert = useCallback(
    (onDiscard: () => void) => {
      Alert.alert(t("task.discardConfirm"), t("task.discardWarning"), [
        {
          text: tCommon("actions.cancel"),
          style: "cancel",
        },
        {
          text: t("task.discard"),
          onPress: onDiscard,
          style: "destructive",
        },
      ]);
    },
    [t, tCommon],
  );

  const currentEditSnapshot = useMemo(() => {
    if (!taskId) {
      return null;
    }

    const snapshot: EditTaskSnapshot = {
      title: formik.values.title.trim(),
      assigneeId: formik.values.assignee?.id ?? null,
      dueDate: formik.values.dueDate || null,
      tags: [...formik.values.tags].sort(),
      locationKey: getLocationKey(location),
      keyplanId: selectedKeyplan?.id ?? null,
      existingAttachmentIds: getEditableAttachmentIds(
        (task?.fields?.attachment || []) as { id: string; filename: string }[],
      ),
      pendingAttachmentIds: pendingAttachments
        .map(
          ({ uri, fileName, mimeType }) => `${uri}::${fileName}::${mimeType}`,
        )
        .sort(),
    };

    return serializeEditTaskSnapshot(snapshot);
  }, [
    taskId,
    formik.values.title,
    formik.values.assignee?.id,
    formik.values.dueDate,
    formik.values.tags,
    location,
    selectedKeyplan?.id,
    task?.fields?.attachment,
    pendingAttachments,
  ]);

  const hasUnsavedEditChanges = Boolean(
    taskId &&
      initialEditSnapshot &&
      currentEditSnapshot &&
      initialEditSnapshot !== currentEditSnapshot,
  );

  usePreventRemove(
    Boolean(
      taskId &&
        hasUnsavedEditChanges &&
        !formik.isSubmitting &&
        !allowDiscardNavigation,
    ),
    ({ data }) => {
      showDiscardAlert(() => {
        setAllowDiscardNavigation(true);
        navigation.dispatch(data.action);
      });
    },
  );

  // useAutoSubmit(formik, [image?.uri], !taskId);

  useEffect(() => {
    if (!users.length) return;

    if (taskId) {
      setIsTaskLoading(true);
      getTaskById(taskId as string)
        .then((task) => {
          const assignee = users?.find((user) =>
            getTaskExternalAssigneeCustomField(task).includes(user.id),
          );
          const existingPin = taskPinsData?.[0] || null;
          const existingPinWithMisc = existingPin as
            | (Pin & {
                miscellaneous?: {
                  x?: number;
                  y?: number;
                };
                x?: number;
                y?: number;
              })
            | null;
          const initialLocation = existingPin
            ? {
                ...existingPin,
                x:
                  existingPinWithMisc?.miscellaneous?.x ??
                  existingPinWithMisc?.x ??
                  existingPinWithMisc?.cx,
                y:
                  existingPinWithMisc?.miscellaneous?.y ??
                  existingPinWithMisc?.y ??
                  existingPinWithMisc?.cy,
              }
            : null;
          const initialKeyplan = existingPin
            ? keyplansData?.keyplans.find(
                (kp) => kp.id === existingPin.keyplan_id,
              ) || null
            : null;

          setFormValues({
            title: task?.fields.summary || "",
            assignee,
            dueDate: task?.fields.duedate || undefined,
            project: task?.id || "",
            tags: task?.fields.labels || [],
          });
          setTask(task);
          // Load existing pin for this task
          // Set the selected keyplan if we have a pin
          if (initialLocation) {
            setLocation(initialLocation);
          }
          if (initialKeyplan) {
            setSelectedKeyplan(initialKeyplan);
          }

          setAllowDiscardNavigation(false);
          setAttachmentsMarkedForDeletion([]);
          setInitialEditSnapshot(
            serializeEditTaskSnapshot({
              title: task?.fields.summary?.trim() || "",
              assigneeId: assignee?.id || null,
              dueDate: task?.fields.duedate || null,
              tags: [...(task?.fields.labels || [])].sort(),
              locationKey: getLocationKey(initialLocation),
              keyplanId: initialKeyplan?.id ?? null,
              existingAttachmentIds: getEditableAttachmentIds(
                (task?.fields?.attachment || []) as {
                  id: string;
                  filename: string;
                }[],
              ),
              pendingAttachmentIds: [],
            }),
          );
        })
        .finally(() => {
          setIsTaskLoading(false);
        });
    }
  }, [
    taskId,
    users,
    isTransitioningTask,
    taskPinsData,
    keyplansData,
    getTaskExternalAssigneeCustomField,
    setFormValues,
    setAttachmentsMarkedForDeletion,
  ]);

  // Load image from temp state if it exists (coming from image preview)
  useEffect(() => {
    if (temp?.taskImage && !taskId) {
      appendPendingAttachments([
        {
          id: `pending-chat-${Date.now()}-${temp.taskImage.uri}`,
          uri: temp.taskImage.uri,
          fileName:
            temp.taskImage.fileName ||
            temp.taskImage.uri.split("/").pop() ||
            "photo.jpg",
          mimeType: temp.taskImage.mimeType || "image/jpeg",
        },
      ]);
      // Clear taskImage from temp after loading to prevent reuse on next visit
      setTemp((prev) => ({
        ...prev,
        taskImage: undefined,
      }));
    }
  }, [appendPendingAttachments, temp?.taskImage, taskId, setTemp]);

  const window = Dimensions.get("window");
  const videoPlayer = useVideoPlayer(selectedVideoUri || null, (player) => {
    if (selectedVideoUri) {
      player.play();
    }
  });

  useEffect(() => {
    if (!selectedVideoUri) {
      videoPlayer.pause();
    }
  }, [selectedVideoUri, videoPlayer]);

  // Show loading indicator while essential data is loading
  // For edit mode (taskId exists), wait for task, user and jiraCustomField to load
  // For create mode, only wait for jiraCustomField to load
  const isLoadingEssentialData = taskId
    ? isJiraCustomFieldLoading || isCurrentUserLoading || isTaskLoading
    : isJiraCustomFieldLoading;

  if (isLoadingEssentialData) {
    return <LoadingIndicator mode="light" overlay={true} />;
  }

  const renderHeaderRightButton = () => {
    if (!canEditTask) return <Box className="flex-1" />;

    if (!taskId) {
      return (
        <TouchableOpacity
          className="flex-1 flex-row-reverse"
          onPress={async () => {
            await formik.submitForm();
          }}
          disabled={
            Object.keys(formik.errors).length > 0 || formik.isSubmitting
          }
        >
          <Text
            className={classNames("color-info-500", {
              "color-gray-300":
                Object.keys(formik.errors).length > 0 || formik.isSubmitting,
            })}
            size="lg"
          >
            {tCommon("actions.save")}
          </Text>
        </TouchableOpacity>
      );
    }

    return (
      <Box className="relative flex-1 flex-row-reverse">
        <HStack className="gap-4">
          <TouchableOpacity
            className="flex flex-row-reverse"
            onPress={async () => {
              await formik.submitForm();
            }}
            disabled={
              Object.keys(formik.errors).length > 0 || formik.isSubmitting
            }
          >
            <Text
              className={classNames("color-info-500", {
                "color-gray-300":
                  Object.keys(formik.errors).length > 0 || formik.isSubmitting,
              })}
              size="lg"
            >
              {tCommon("actions.save")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex flex-row-reverse"
            onPress={() => setIsMoreOptionsVisible(true)}
          >
            <EllipsisVertical size={24} color="black" />
          </TouchableOpacity>
        </HStack>
        {isMoreOptionsVisible && (
          <VStack className="absolute -bottom-[250%] right-0 z-10">
            {!!taskId && !!canDeleteTask && (
              <TouchableOpacity
                onPress={() => {
                  Alert.alert(
                    t("task.deleteConfirm"),
                    t("task.deleteWarning"),
                    [
                      {
                        text: tCommon("actions.cancel"),
                        onPress: () => {},
                        style: "cancel",
                      },
                      {
                        text: tCommon("actions.delete"),
                        onPress: () => {
                          deleteTaskAsync(taskId as string);
                        },
                        style: "destructive",
                      },
                    ],
                  );
                  setIsMoreOptionsVisible(false);
                }}
              >
                <HStack className="gap-4 items-center bg-white px-4 py-2 rounded-lg shadow-lg">
                  <TrashIcon size={18} color="red" />
                  <Text className="color-error-500">
                    {tCommon("actions.delete")}
                  </Text>
                </HStack>
              </TouchableOpacity>
            )}
          </VStack>
        )}
      </Box>
    );
  };

  return (
    <Box className="bg-background-0 flex-1">
      {isMoreOptionsVisible && (
        <Box style={[StyleSheet.absoluteFill, { zIndex: 8, flex: 1 }]}>
          <TouchableOpacity
            className="flex-1"
            onPress={() => {
              setIsMoreOptionsVisible(false);
            }}
          >
            <Box />
          </TouchableOpacity>
        </Box>
      )}
      {!hideHeader && (
        <Container
          as={Box}
          style={{ paddingTop: insets.top }}
          className="bg-white py-0"
        >
          <Box
            className={classNames(Platform.OS === "android" ? "py-4" : "pb-4")}
          >
            <HStack className="justify-between items-center">
              <TouchableOpacity
                disabled={formik.isSubmitting}
                className="flex-1"
                onPress={() => {
                  if (onClose) {
                    if (
                      taskId &&
                      hasUnsavedEditChanges &&
                      !allowDiscardNavigation
                    ) {
                      showDiscardAlert(() => {
                        setAllowDiscardNavigation(true);
                        onClose();
                      });
                      return;
                    }
                    onClose();
                  } else if (!taskId) {
                    showDiscardAlert(() => router.back());
                  } else {
                    router.back();
                  }
                }}
              >
                <ChevronLeft color={formik.isSubmitting ? "gray" : "black"} />
              </TouchableOpacity>
              <TouchableOpacity className="flex-1">
                <Heading className="text-center font-[500]">
                  {taskId
                    ? canEditTask
                      ? t("task.editTitle")
                      : t("task.viewTitle")
                    : t("task.newTitle")}
                </Heading>
              </TouchableOpacity>
              {renderHeaderRightButton()}
            </HStack>
          </Box>
        </Container>
      )}
      <Container className="flex-1">
        <ScrollView
          showsVerticalScrollIndicator={false}
          scrollEnabled={!isAttachmentStripDragging}
          nestedScrollEnabled
        >
          {!canEditTask && (
            <HStack className="gap-2 items-center pt-4 pb-0">
              <Info color="gray" size={16} />
              <Text className="text-typography-600" size="md">
                {t("task.noPermissionToEdit")}
              </Text>
            </HStack>
          )}
          <Card className="gap-4 pt-4 rounded-2xl border-2 border-gray-200 mt-4">
            <HStack
              className={classNames("gap-2 items-center w-full", {
                "border px-2 border-red-500 rounded-lg": formik.errors.title,
              })}
            >
              <HStack className="flex-1">
                <TextInput
                  returnKeyType="done"
                  returnKeyLabel="done"
                  multiline
                  submitBehavior="blurAndSubmit"
                  className={classNames(
                    "text-typography-0 font-geist font-semibold text-xl mb-1",
                    {
                      "flex-1": formik.values.title,
                      "line-through": isTaskDone(task as any),
                    },
                  )}
                  onChangeText={(text) => {
                    if (canEditTask) {
                      formik.setFieldValue("title", text);
                    }
                  }}
                  placeholder={t("task.titlePlaceholder")}
                  placeholderTextColor="#737373"
                  value={formik.values.title}
                  readOnly={!canEditTask}
                  editable={canEditTask}
                />
                {!formik.values.title && (
                  <Text className="text-red-500" size="lg">
                    *
                  </Text>
                )}
              </HStack>
              {taskId && formik.values.title && (
                <HStack className="justify-end items-start">
                  <PopoverInput
                    className="flex-1"
                    renderLabel={(sourceRef, showPopover) => (
                      <TouchableOpacity
                        onPress={canEditTask ? showPopover : undefined}
                        ref={sourceRef}
                        disabled={!canEditTask}
                      >
                        <CustomCheckBox
                          active={isTaskDone(task || undefined)}
                        />
                      </TouchableOpacity>
                    )}
                    options={[
                      {
                        label: "Add completion photo",
                        value: "completion-photo",
                        renderOption() {
                          return (
                            <HStack className="gap-4 px-4 py-2 items-center">
                              <CameraIcon color="black" size={20} />
                              <Text>{t("task.addCompletionPhoto")}</Text>
                            </HStack>
                          );
                        },
                        async onPress() {
                          if (canEditTask) {
                            openCompletionPhotoPicker();
                          }
                        },
                      },
                      {
                        label: "Just mark complete",
                        value: "just-mark-complete",
                        renderOption() {
                          return (
                            <HStack className="gap-4 px-4 py-2 items-center">
                              <CheckCircleIcon color="black" size={20} />
                              <Text>{t("task.justMarkComplete")}</Text>
                            </HStack>
                          );
                        },
                        async onPress() {
                          if (canEditTask) {
                            await transitionTaskMutation({
                              taskId: taskId as string,
                            });
                          }
                        },
                      },
                    ]}
                  />
                </HStack>
              )}
            </HStack>
            <Text
              className={classNames("text-typography-500", {
                "text-red-500": formik.errors.title,
              })}
            >
              {formik.errors.title ||
                tErrors("task.titleMaxLength", {
                  current: formik.values.title?.length || 0,
                  max: 100,
                })}
            </Text>
          </Card>
          {task && isTaskDone(task) && !!completionAttachmentUrl && (
            <ExpandableCard title={t("task.completionDocumentation")}>
              <Box className="py-1">
                <HStack className="gap-1 items-center">
                  <CalendarCheck2 size={18} color="black" />
                  <Text className="text-typography-900">
                    {t("task.completionDate")}
                  </Text>
                </HStack>
                <HStack>
                  <DatePreview
                    onPress={() => {}}
                    date={task.fields.statuscategorychangedate}
                  />
                </HStack>
              </Box>
              <Box className="py-1">
                <HStack className="gap-1 items-center">
                  <UserRoundCheck size={18} color="black" />
                  <Text className="text-typography-900">
                    {t("task.completedBy")}
                  </Text>
                </HStack>
                <Box className="items-center flex-1 justify-start flex-row gap-4">
                  <HStack className="items-center bg-info-0 rounded-full mt-1 px-4 gap-2 h-[40px] flex">
                    {externalUpdater?.sendbirdUser?.profile_url && (
                      <Image
                        source={{
                          uri: externalUpdater?.sendbirdUser?.profile_url,
                        }}
                        className="w-[24] h-[24] rounded-full"
                      />
                    )}
                    <Text className="text-info-600">
                      {externalUpdater?.display_name}
                    </Text>
                  </HStack>
                </Box>
              </Box>
              <Box className="py-1">
                <HStack className="gap-1 items-center">
                  <Camera size={18} color="black" />
                  <Text className="text-typography-900">
                    {t("task.completionPhoto")}
                  </Text>
                </HStack>
                <HStack className="gap-2 mt-4 items-center justify-between flex-wrap">
                  <TouchableOpacity
                    onPress={() => setSelectedImage(completionAttachmentUrl)}
                  >
                    <Image
                      source={{
                        uri: completionAttachmentUrl,
                      }}
                      contentFit="cover"
                      className="w-full aspect-video rounded-lg flex-1"
                    />
                  </TouchableOpacity>
                </HStack>
              </Box>
            </ExpandableCard>
          )}
          <ExpandableCard title={t("task.projectInfo")}>
            <HStack className="items-center gap-2 mb-2">
              <House color="black" size={14} />
              <Text size="lg" className="text-typography-900">
                {t("task.selectProject")}
              </Text>
            </HStack>
            <HStack>
              <FlatList
                scrollEnabled
                horizontal
                data={projects}
                keyExtractor={(item) => item.id}
                showsHorizontalScrollIndicator={false}
                overScrollMode="always"
                onEndReached={handleLoadMoreProjects}
                onEndReachedThreshold={0.5}
                style={{
                  flex: 1,
                  marginTop: -24,
                  overflow: "hidden",
                }}
                renderItem={({ item: _project }) => {
                  const {
                    id: projectId,
                    thumbnailUrl: projectAvatar,
                    projectKey,
                  } = _project;

                  const isProjectSelected = projectId === project?.id;
                  return (
                    <TouchableOpacity
                      className={classNames(
                        "mr-4 flex flex-col justify-center items-center",
                        {
                          "opacity-65": !isProjectSelected || !canEditTask,
                        },
                      )}
                      disabled={!canEditTask}
                      onPress={() => canEditTask && setProject(_project)}
                    >
                      <SquareAvatar
                        nameClassName={classNames(
                          isProjectSelected
                            ? "bg-info-500 color-white border-info-500 px-3 py-1 border rounded-full font-bold"
                            : "py-1",
                        )}
                        imageClassName={classNames(
                          isProjectSelected && "border-info-500 border-2",
                        )}
                        uri={projectAvatar}
                        name={projectKey}
                        badgeCount={0}
                        size="md"
                      />
                    </TouchableOpacity>
                  );
                }}
                ListFooterComponent={
                  isFetchingNextPage ? (
                    <Box className="justify-center items-center px-2 h-12">
                      <LoadingIndicator size={24} hideOverlay />
                    </Box>
                  ) : null
                }
              />
            </HStack>
            <Box className="py-1">
              <HStack className="gap-1 items-center">
                <Icon as={UserRound} />
                <Text className="text-typography-900">
                  {t("task.assignee")}
                </Text>
              </HStack>
              {!formik.values.assignee ? (
                <TouchableOpacity
                  onPress={() => canEditTask && toggleAssigneePicker(true)}
                  disabled={!canEditTask}
                >
                  <InputGS
                    className={classNames(
                      "border-gray-200 rounded-lg data-[focus=true]:border-gray-200 w-full mt-1",
                      {
                        "opacity-50": !canEditTask,
                      },
                    )}
                    size="xl"
                    pointerEvents="none"
                    isReadOnly
                  >
                    <InputField
                      className="text-typography-600 text-md"
                      value={t("task.selectUser")}
                      editable={false}
                    />
                    <InputSlot className="mr-2">
                      <Icon as={ChevronRightIcon} />
                    </InputSlot>
                  </InputGS>
                </TouchableOpacity>
              ) : (
                <Box className="items-center flex-1 justify-start flex-row gap-4">
                  <HStack className="items-center bg-info-0 rounded-full mt-1 px-4 gap-2 h-[40px] flex">
                    <CustomAvatar
                      profileUrl={
                        formik.values.assignee?.sendbirdUser?.profile_url
                      }
                      userName={formik.values.assignee?.display_name}
                      size="sm"
                    />
                    <Text
                      className="text-info-600 max-w-[200px]"
                      numberOfLines={1}
                      ellipsizeMode="tail"
                      isTruncated
                    >
                      {formik.values.assignee.display_name}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        if (canEditTask) {
                          formik.setFieldValue("assignee", undefined);
                        }
                      }}
                      disabled={!canEditTask}
                    >
                      <Icon
                        as={CloseIcon}
                        color={canEditTask ? "#0B8DCD" : "#CCCCCC"}
                        className="ml-3"
                      />
                    </TouchableOpacity>
                  </HStack>
                </Box>
              )}
              {(formik.errors as any)["assignee.name"] && (
                <Text className="mt-1 text-red-500">
                  {(formik.errors as any)["assignee.name"]}
                </Text>
              )}
            </Box>
            <Box className="py-1">
              <HStack className="gap-1 items-center">
                <Icon as={Calendar} />
                <Text className="text-typography-900">{t("task.dueDate")}</Text>
              </HStack>
              <HStack className="items-center justify-start gap-4">
                {!formik.values.dueDate ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <HStack className="py-2 gap-4">
                      <TouchableOpacity
                        className={classNames(
                          "px-2 py-1 rounded-xl flex justify-center items-center gap-2 border border-border-100 bg-secondary-100",
                          {
                            "opacity-50": !canEditTask,
                          },
                        )}
                        onPress={() => {
                          if (canEditTask) {
                            formik.setFieldValue("dueDate", TODAY_DATE);
                          }
                        }}
                        disabled={!canEditTask}
                      >
                        <HStack className="w-full">
                          <CalendarCheck color="#B45A1A" size={18} />
                        </HStack>
                        <Text className="color-typography-600">
                          {tCommon("time.today")}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        className={classNames(
                          "px-2 py-1 rounded-xl flex justify-center items-center gap-2 border border-border-100 bg-secondary-100",
                          {
                            "opacity-50": !canEditTask,
                          },
                        )}
                        onPress={() => {
                          if (canEditTask) {
                            formik.setFieldValue("dueDate", TOMORROW_DATE);
                          }
                        }}
                        disabled={!canEditTask}
                      >
                        <HStack className="w-full">
                          <ArrowRightFromLine color="#0B8DCD" size={18} />
                        </HStack>
                        <Text className="color-typography-600">
                          {tCommon("time.tomorrow")}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        className={classNames(
                          "px-2 py-1 rounded-xl flex justify-center items-center gap-2 border border-border-100 bg-secondary-100",
                          {
                            "opacity-50": !canEditTask,
                          },
                        )}
                        onPress={() => {
                          if (canEditTask) {
                            formik.setFieldValue("dueDate", THIS_WEEK_DATE);
                          }
                        }}
                        disabled={!canEditTask}
                      >
                        <HStack className="w-full">
                          <CircleStop color="#2A7948" size={18} />
                        </HStack>
                        <Text className="color-typography-600">
                          {t("tasks.thisWeek")}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        className={classNames(
                          "px-2 py-1 rounded-xl flex justify-center items-center gap-2 border border-border-100 bg-secondary-100",
                          {
                            "opacity-50": !canEditTask,
                          },
                        )}
                        onPress={() => canEditTask && toggleDatePicker(true)}
                        disabled={!canEditTask}
                      >
                        <HStack className="w-full">
                          <CalendarDays color="gray" size={18} />
                        </HStack>
                        <Text className="color-typography-600">
                          {t("task.more")}
                        </Text>
                      </TouchableOpacity>
                    </HStack>
                  </ScrollView>
                ) : (
                  <Box className="my-2">
                    <DatePreview
                      onPress={() => {
                        if (canEditTask) {
                          Alert.alert(t("task.changeDueDateConfirm"), "", [
                            {
                              text: tCommon("actions.cancel"),
                              onPress: () => {},
                              style: "cancel",
                            },
                            {
                              text: t("task.continue"),
                              onPress: () => {
                                formik.setFieldValue("dueDate", undefined);
                              },
                              style: "default",
                            },
                          ]);
                        }
                      }}
                      date={formik.values.dueDate}
                    />
                  </Box>
                )}
              </HStack>
              {formik.errors.dueDate && (
                <Text
                  className={classNames("text-typography-500 mt-1", {
                    "text-red-500": formik.errors.dueDate,
                  })}
                >
                  {formik.errors.dueDate}
                </Text>
              )}
            </Box>
            <TaskAttachmentsSection
              canEditTask={canEditTask}
              t={t}
              taskAttachments={taskAttachments}
              attachmentThumbnailMap={attachmentThumbnailMap}
              onPickPhotoAttachments={pickPhotoAttachments}
              onPickFileAttachments={pickFileAttachments}
              onRemoveAttachment={handleRemoveAttachment}
              onOpenAttachmentPreview={openAttachmentPreview}
              onAttachmentStripDraggingChange={setIsAttachmentStripDragging}
            />
            <Box className="py-1">
              <HStack className="gap-1 items-center mb-1">
                <Icon as={MapPin} />
                <Text className="text-typography-900">
                  {t("task.location")}
                </Text>
              </HStack>
              {!location ? (
                <TouchableOpacity
                  onPress={() => canEditTask && toggleLocationPicker(true)}
                  disabled={!canEditTask}
                >
                  <InputGS
                    className={classNames(
                      "border-gray-200 rounded-lg data-[focus=true]:border-gray-200 w-full mt-1",
                      {
                        "opacity-50": !canEditTask,
                      },
                    )}
                    size="xl"
                    isReadOnly
                    pointerEvents="none"
                  >
                    <InputField
                      editable={false}
                      className="text-typography-600 text-md"
                      value={t("task.pinToKeyplan")}
                    />
                    <InputSlot className="mr-2">
                      <Icon as={ChevronRightIcon} />
                    </InputSlot>
                  </InputGS>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={() => canEditTask && toggleLocationPicker(true)}
                  disabled={!canEditTask}
                >
                  <Box className="flex-row items-center gap-2 flex">
                    <Tag
                      className={classNames(
                        "px-4 py-2 w-[100px] text-white bg-primary-0",
                        {
                          "opacity-50": !canEditTask,
                        },
                      )}
                      color="white"
                    >
                      {t("task.location")}
                    </Tag>
                    <Icon
                      as={EditIcon}
                      color={canEditTask ? "black" : "#CCCCCC"}
                    />
                  </Box>
                </TouchableOpacity>
              )}
            </Box>
            <Box className="py-1">
              <HStack className="gap-1 items-center mb-1">
                <TagIcon size={18} color="black" />
                <Text className="text-typography-900">
                  {t("task.category")}
                </Text>
              </HStack>
              {tags.length === 0 && (
                <TouchableOpacity
                  onPress={() => canEditTask && showCategoryModal(true)}
                  disabled={!canEditTask}
                >
                  <InputGS
                    className={classNames(
                      "border-gray-200 rounded-lg data-[focus=true]:border-gray-200 w-full mt-1",
                      {
                        "opacity-50": !canEditTask,
                      },
                    )}
                    size="xl"
                    pointerEvents="none"
                    isReadOnly
                  >
                    <InputField
                      className="text-typography-600 text-md"
                      value={t("task.workCategory")}
                      editable={false}
                    />
                    <InputSlot className="mr-2">
                      <Icon as={ChevronRightIcon} />
                    </InputSlot>
                  </InputGS>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => canEditTask && showCategoryModal(true)}
                disabled={!canEditTask}
              >
                <HStack className="gap-2 mt-4 items-center justify-between flex-wrap">
                  <HStack className="gap-2 flex-wrap">
                    {tags.map((tag) => (
                      <Tag key={tag} color={getTagColor(tag)}>
                        {tag}
                      </Tag>
                    ))}
                  </HStack>
                </HStack>
              </TouchableOpacity>
            </Box>
            <Box className="py-1">
              <HStack className="gap-1 items-center">
                <Icon as={UserRound} />
                <Text className="text-typography-900">
                  {t("task.creator")}
                  <Text className="text-red-500">*</Text>
                </Text>
              </HStack>
              <Box className="items-center flex-1 justify-start flex-row gap-4">
                <HStack className="items-center bg-info-0 rounded-full mt-1 px-4 gap-2 h-[40px] flex">
                  <CustomAvatar
                    profileUrl={externalReporter?.sendbirdUser?.profile_url}
                    userName={externalReporter?.sendbirdUser.nickname || ""}
                    size="sm"
                  />
                  <Text
                    className="text-info-600 max-w-[240px]"
                    numberOfLines={1}
                    isTruncated
                  >
                    {externalReporter?.sendbirdUser.nickname}
                  </Text>
                </HStack>
              </Box>
            </Box>
          </ExpandableCard>
          <Box className="h-[200]" />
        </ScrollView>
        {isPickingDate && (
          <BottomSheet
            fluid
            isBackdropVisible
            enablePanDownToClose
            snapPoints={["70%"]}
            index={0}
            onClose={() => toggleDatePicker(false)}
          >
            <Box className="flex-1 justify-center items-center">
              <DateTimePicker
                display="inline"
                mode="date"
                value={
                  formik.values.dueDate
                    ? new Date(formik.values.dueDate)
                    : new Date()
                }
                onChange={(event, date) => {
                  if (date) {
                    formik.setFieldValue("dueDate", format(date, DATE_FORMAT));
                    toggleDatePicker(false);
                  }
                }}
              />
            </Box>
          </BottomSheet>
        )}
        {isPickingAssignee && (
          <BottomSheet
            fluid
            enablePanDownToClose
            snapPoints={["100%"]}
            index={0}
            onClose={() => toggleAssigneePicker(false)}
          >
            <Container className="flex-1 w-full h-full">
              <SectionList
                className="flex-1"
                showsVerticalScrollIndicator={false}
                sections={[
                  {
                    title: t("task.suggestedUsers"),
                    data: (users || []).filter((user) =>
                      userQuery
                        ? user.display_name
                            .toLowerCase()
                            .includes(userQuery.toLowerCase())
                        : true,
                    ),
                  },
                ]}
                keyExtractor={(item, index) => item.id + index}
                ItemSeparatorComponent={() => <Divider />}
                renderItem={({ item, index }) => {
                  const uri = item.sendbirdUser?.profile_url;
                  return (
                    <TouchableOpacity
                      className="py-3 justify-between items-center flex flex-row"
                      onPress={() => {
                        formik.setFieldValue("assignee", {
                          ...item,
                          avatar: uri,
                        });
                        toggleAssigneePicker(false);
                      }}
                    >
                      <HStack className="items-center">
                        <CustomAvatar
                          size="lg"
                          profileUrl={uri}
                          userName={item.display_name}
                          showEditIcon={true}
                        />
                        <Box className="flex-1 pl-4 max-w-[300px]">
                          <Heading
                            size="md"
                            numberOfLines={1}
                            ellipsizeMode="tail"
                          >
                            {item.display_name}
                          </Heading>
                        </Box>
                      </HStack>

                      <RadioGroup pointerEvents="none">
                        <Radio
                          value={item.display_name}
                          size="md"
                          isInvalid={false}
                          isDisabled={false}
                        >
                          <RadioIndicator>
                            <RadioIcon as={CircleIcon} />
                          </RadioIndicator>
                        </Radio>
                      </RadioGroup>
                    </TouchableOpacity>
                  );
                }}
                ListHeaderComponent={
                  <VStack className="mb-6">
                    <Heading size="md">{t("task.assignee")}(s)</Heading>
                    <HStack className="w-full gap-4 mt-4">
                      <Input
                        className="flex-1"
                        placeholder={t("search.placeholder")}
                        size="lg"
                        icon={SearchIcon}
                        fieldProps={{
                          value: userQuery,
                          onChangeText(value) {
                            setUserQuery(value);
                          },
                        }}
                      />
                      <Box className="items-center justify-center">
                        <TouchableOpacity
                          className="bg-background-0 p-2 rounded-lg"
                          onPress={() => {}}
                        >
                          <Ionicons name="list-outline" size={24} />
                        </TouchableOpacity>
                      </Box>
                    </HStack>
                  </VStack>
                }
                renderSectionHeader={({ section: { title } }) => (
                  <Heading size="sm" className="pb-4 bg-white">
                    {t("task.suggestedUsers")}
                  </Heading>
                )}
              />
            </Container>
          </BottomSheet>
        )}
        {isPickingLocation && (
          <BottomSheet
            fluid
            enablePanDownToClose
            snapPoints={["100%"]}
            index={0}
            onClose={() => toggleLocationPicker(false)}
          >
            <HStack className="justify-between items-center px-4 pb-4">
              {selectedKeyplan && (
                <TouchableOpacity onPress={() => setSelectedKeyplan(null)}>
                  <Text className="color-info-500" size="lg">
                    {tCommon("actions.back")}
                  </Text>
                </TouchableOpacity>
              )}
              <Heading className="text-left font-[500]">
                {!selectedKeyplan
                  ? t("task.selectKeyplan")
                  : t("task.pinLocation")}
              </Heading>
              {selectedKeyplan && (
                <TouchableOpacity
                  onPress={() => {
                    toggleLocationPicker(false);
                  }}
                >
                  <Text
                    className={classNames("color-info-500", {
                      "color-gray-300": Object.keys(formik.errors).length > 0,
                    })}
                    size="lg"
                  >
                    {tCommon("actions.done")}
                  </Text>
                </TouchableOpacity>
              )}
            </HStack>
            {!selectedKeyplan ? (
              <ThumbnailSelector
                jiraProjectId={project?.jiraProjectId || ""}
                className="px-4 py-4"
                isLoading={isKeyplansLoading}
                data={keyplansData}
                setSelectedKeyplan={setSelectedKeyplan}
              />
            ) : (
              <ConstructionMap
                url={selectedKeyplan?.presigned_url}
                // pins={location ? [location] : []}
                initialPin={location as Pin}
                onNewPinPress={setLocation}
                pinType="task"
              />
            )}
          </BottomSheet>
        )}
      </Container>
      {(status === "pending" ||
        isTransitioningTask ||
        isSavingTaskSuggestion ||
        isCreatingTask ||
        isUpdatingTask ||
        isUploadingAttachment ||
        isDeletingAttachment ||
        isAttachmentPreviewLoading) && (
        <OverlayBlurView>
          <Center className="flex-1">
            <LoadingIndicator hideOverlay />
          </Center>
        </OverlayBlurView>
      )}
      <AddTagModal
        visible={isCategoryModalVisible}
        tags={tags}
        onChangeTags={(tags) => formik.setFieldValue("tags", tags)}
        onClose={() => showCategoryModal(false)}
      />
      {selectedVideoUri && (
        <Modal
          style={{ width: window.width, height: window.height }}
          animationType="slide"
          visible
          transparent
          statusBarTranslucent
          onRequestClose={() => setSelectedVideoUri(undefined)}
        >
          <Box
            className="bg-black"
            style={{
              width: window.width,
              height: window.height,
              position: "relative",
            }}
          >
            <VideoView
              player={videoPlayer}
              style={StyleSheet.absoluteFillObject}
              contentFit="contain"
              nativeControls
              allowsFullscreen
              allowsPictureInPicture
            />
            <TouchableOpacity
              className="px-4"
              style={{
                zIndex: 999,
                position: "absolute",
                top: insets.top,
                left: 0,
              }}
              onPress={() => {
                videoPlayer.pause();
                setSelectedVideoUri(undefined);
              }}
            >
              <EvilIcons name="close" size={32} color="white" />
            </TouchableOpacity>
          </Box>
        </Modal>
      )}
      {selectedPdfUri && (
        <Modal
          style={{ width: window.width, height: window.height }}
          animationType="slide"
          visible
          transparent
          statusBarTranslucent
          onRequestClose={() => setSelectedPdfUri(undefined)}
        >
          <Box
            className="bg-black"
            style={{
              width: window.width,
              height: window.height,
              position: "relative",
            }}
          >
            <Pdf
              source={{ uri: selectedPdfUri }}
              style={StyleSheet.absoluteFillObject}
              onError={(error) => {
                Logger.error("Failed to render PDF", error);
              }}
            />
            <TouchableOpacity
              className="px-4"
              style={{
                zIndex: 999,
                position: "absolute",
                top: insets.top,
                left: 0,
              }}
              onPress={() => setSelectedPdfUri(undefined)}
            >
              <EvilIcons name="close" size={32} color="white" />
            </TouchableOpacity>
          </Box>
        </Modal>
      )}
      {selectedImage && (
        <Modal
          style={{ width: window.width, height: window.height }}
          animationType="slide"
          visible
          transparent
          onRequestClose={() => setSelectedImage(undefined)}
        >
          <Box
            className="bg-white"
            style={{
              width: window.width,
              height: window.height,
              position: "relative",
            }}
          >
            <ZoomableImageView
              style={StyleSheet.absoluteFillObject}
              source={{ uri: selectedImage }}
              resizeMode={"contain"}
              onLoadEnd={() => {}}
            />
            {/* Dont change order of component, nested touchable opacity to make it works on android */}
            <TouchableOpacity
              className="px-4"
              style={{
                zIndex: 999,
                position: "absolute",
                top: insets.top,
                left: 0,
              }}
              // disabled
              onPress={() => setSelectedImage(undefined)}
            >
              <TouchableOpacity onPress={() => setSelectedImage(undefined)}>
                <EvilIcons name="close" size={32} color="black" />
              </TouchableOpacity>
            </TouchableOpacity>
          </Box>
        </Modal>
      )}
    </Box>
  );
};

const ProtectedCreateTodo = () => (
  <RouteGuard>
    <CreateTodo />
  </RouteGuard>
);

export { CreateTodo };
export default ProtectedCreateTodo;
