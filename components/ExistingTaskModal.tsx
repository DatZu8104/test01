import { getAttachmentUrl, Issue, uploadAttachment } from "@/api/task";
import { JIRA_COMPLETION_IMAGE_NAME } from "@/constants/token";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { useGetJiraCustomField } from "@/hooks/react-query/useGetJiraCustomField";
import { useGetTaskByJQL } from "@/hooks/react-query/useGetTaskByJQL";
import useGetUsers from "@/hooks/react-query/useGetUsers";
import { useTaskPermission } from "@/hooks/useTaskPermission";
import { Logger } from "@/local_packages/uikit-utils/src/shared/logger";
import { projectState } from "@/recoil/projectState";
import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import React, { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilValue } from "recoil";
import ExistingTaskItem from "./ExistingTaskItem";
import Input from "./Input";
import { HStack } from "./ui/hstack";
import { SearchIcon } from "./ui/icon";
const ExistingTaskModal = ({
  isTaskSelectionOpen,
  setIsTaskSelectionOpen,
  imageUri,
  onShowSuccessModal,
}: {
  isTaskSelectionOpen: boolean;
  setIsTaskSelectionOpen: (isTaskSelectionOpen: boolean) => void;
  imageUri: string;
  onShowSuccessModal: (taskName: string, taskId: string) => void;
}) => {
  const { t } = useTranslation("project");

  const safeAreaInsets = useSafeAreaInsets();
  const [taskQuery, setTaskQuery] = useState("");
  const project = useRecoilValue(projectState);
  const sortBy = "created";
  const filterBy = "all task";
  const { data: user } = useGetCurrentUser();
  const { checkTaskPermission } = useTaskPermission();
  const queryClient = useQueryClient();
  const { data: users } = useGetUsers(project?.jiraProjectId || "");
  const { data: jiraCustomField } = useGetJiraCustomField(
    project!.jiraProjectId,
  );

  // Setup mutation
  const { mutateAsync: uploadAttachmentMutation, isPending: isUploading } =
    useMutation({
      mutationFn: uploadAttachment,
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["getAttachmentContent"] });
        queryClient.invalidateQueries({ queryKey: ["getTasksByJql"] });
      },
      onError: (error) => {
        Logger.error("Upload error:", error);
      },
    });
  const toJql = ({
    sortBy,
    filterBy,
    userId,
  }: {
    sortBy: string;
    filterBy: string;
    userId: string;
  }) => {
    if (filterBy !== "all task") {
      return `AND "${filterBy}" ~ "${userId}" ORDER BY ${sortBy} DESC `;
    }

    return `ORDER BY ${sortBy} DESC`;
  };
  const { data, isLoading, isFetching } = useGetTaskByJQL(
    `project=${project?.jiraProjectId || ""} ${toJql({
      sortBy,
      filterBy,
      userId: user?.user_uuid || "",
    })}`,
  );
  const tasks = data?.issues

    .filter((issue) =>
      taskQuery
        ? issue.fields.summary.toLowerCase().includes(taskQuery.toLowerCase())
        : true,
    )
    .filter((issue) => checkTaskPermission(issue).hasPermission);

  const attachmentQueries = useQueries({
    queries:
      tasks?.map((issue) => ({
        queryKey: ["getAttachmentContent", issue.id],
        queryFn: async () => {
          try {
            if (
              !issue?.fields?.attachment ||
              issue.fields.attachment.length === 0
            ) {
              return { issueId: issue.id, url: "" };
            }
            const attachment = issue.fields.attachment.find(
              ({ mimeType, filename }) =>
                mimeType.startsWith("image/") &&
                filename !== JIRA_COMPLETION_IMAGE_NAME,
            );
            const attachmentUrl = attachment
              ? await getAttachmentUrl(attachment.content)
              : "";

            return {
              issueId: issue.id,
              url: attachmentUrl,
            };
          } catch (error) {
            Logger.error("Failed to fetch attachment URL:", error);
            return { issueId: issue.id, url: "" };
          }
        },
        enabled:
          !!issue?.fields?.attachment && issue.fields.attachment.length > 0,
        staleTime: 5 * 60 * 1000,
        gcTime: 10 * 60 * 1000,
      })) || [],
  });

  // Create a map of issueId -> attachment URLs for easy lookup
  const attachmentMap = useMemo(() => {
    const map = new Map<string, string>();
    attachmentQueries.forEach((query) => {
      if (query.data) {
        map.set(query.data.issueId, query.data.url ?? "");
      }
    });
    return map;
  }, [attachmentQueries]);

  const handleTaskSelect = async (task: Issue) => {
    if (!imageUri) return;

    try {
      await uploadAttachmentMutation({
        file: {
          uri: imageUri,
          fileName: `attachment-${Date.now()}.jpg`,
          mimeType: "image/jpeg",
          type: "image",
        } as any,
        issueId: task.id,
      });
      onShowSuccessModal(task.fields.summary, task.id);
      setIsTaskSelectionOpen(false);
    } catch (error) {
      Logger.error("Error attaching image to task:", error);
    }
  };

  const renderItem = useCallback(
    ({ item }: { item: Issue }) => {
      return (
        <ExistingTaskItem
          issue={item}
          onPress={handleTaskSelect}
          users={users}
          jiraCustomField={jiraCustomField}
          attachmentUrl={attachmentMap.get(item.id)}
        />
      );
    },
    [users, jiraCustomField, attachmentMap, handleTaskSelect],
  );

  const keyExtractor = useCallback((item: Issue) => item.id, []);

  const getItemLayout = useCallback(
    (data: any, index: number) => ({
      length: 80,
      offset: 80 * index,
      index,
    }),
    [],
  );

  return (
    <Modal
      visible={isTaskSelectionOpen}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setIsTaskSelectionOpen(false)}
    >
      <View
        className="flex-1 justify-end bg-black/80"
        style={{
          paddingTop: safeAreaInsets.top,
        }}
      >
        <View className="bg-white rounded-t-[10px] h-full">
          {/* Header */}
          <View className="bg-white rounded-t-[10px]">
            <HStack className="items-center justify-between px-4 py-3">
              <TouchableOpacity onPress={() => setIsTaskSelectionOpen(false)}>
                <Text className="font-medium text-lg text-[#0DA6F2]">
                  {t("common:actions.cancel")}
                </Text>
              </TouchableOpacity>

              {/* Title */}
              <Text className="font-medium text-lg text-black">
                {t("existingTaskModal.selectTask")}
              </Text>

              {/* Spacer */}
              <View style={{ width: 60 }} />
            </HStack>

            {/* Search */}
            <View className="px-3 pb-4 ">
              <Input
                placeholder={t("existingTaskModal.searchPlaceholder")}
                size="lg"
                icon={SearchIcon}
                fieldProps={{
                  value: taskQuery,
                  onChangeText(text: string) {
                    setTaskQuery(text);
                  },
                }}
              />
            </View>
          </View>

          {isUploading || (isFetching && !isLoading) ? (
            <View className="flex-1 items-center justify-center bg-white">
              <ActivityIndicator size="small" color="#C7C7CC" />
            </View>
          ) : (
            <FlatList
              data={tasks}
              renderItem={renderItem}
              keyExtractor={keyExtractor}
              getItemLayout={getItemLayout}
              removeClippedSubviews={true}
              maxToRenderPerBatch={10}
              windowSize={5}
              initialNumToRender={10}
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

export default ExistingTaskModal;
