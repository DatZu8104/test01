import { useQueryClient } from "@tanstack/react-query";
import { useRecoilValue, useSetRecoilState } from "recoil";
import { Alert } from "react-native";

import Logger from "@/api/Logger";
import type { GetProjectsResult } from "@/api/projects";
import { useToast } from "@/components/ToastProvider";
import useDispatchExportNotification from "@/hooks/useDispatchExportNotification";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { GET_KEY_PLAN } from "@/hooks/react-query/useGetKeyplan";
import { GET_PROJECTS_QUERY_KEY } from "@/hooks/react-query/useGetProjects";
import { GET_USERS } from "@/hooks/react-query/useGetUsers";
import { useAppWebSocket } from "@/hooks/useAppWebSocket";
import { accountCreationProgressState } from "@/recoil/accountCreationProgressState";
import { authState } from "@/recoil/authAtom";
import { keyplanUploadState } from "@/recoil/keyplanUploadState";
import {
  mediaJobUpdatesState,
  type MediaJobUpdate,
} from "@/recoil/mediaJobUpdatesState";
import type {
  KeyplanCreatedPayload,
  KeyplanMultiPagePayload,
  KeyplanReplacedPayload,
  ProjectInvitationReceivedPayload,
  ProjectMemberAddedPayload,
  ProjectMemberRemovedPayload,
  UserAddedToChannelPayload,
} from "@/utils/websocket";

/**
 * Component that initializes and maintains WebSocket connection for authenticated users.
 * This component should be placed inside RouteGuard or any authenticated route layout.
 *
 * It connects to the generic /websocket endpoint and handles all message types.
 * The connection persists across navigation and is shared by all components.
 *
 * During account creation, this provider updates raw progress data to Recoil.
 * Individual components can transform this data for their UI needs.
 */

export const WebSocketProvider = () => {
  const auth = useRecoilValue(authState);
  const queryClient = useQueryClient();
  const { data: user } = useGetCurrentUser();
  const setProgress = useSetRecoilState(accountCreationProgressState);
  const setIsUploadingKeyplan = useSetRecoilState(keyplanUploadState);
  const { show: showToast } = useToast();
  const setMediaJobUpdates = useSetRecoilState(mediaJobUpdatesState);
  const dispatchExportNotification = useDispatchExportNotification();

  // Only connect if user has a token
  const isAuthenticated = !!auth.token;

  useAppWebSocket({
    token: auth.token,
    enabled: isAuthenticated,
    onMediaJobUrl: (payload) => {
      // Each socket message returns only 1 item with object_key, photo_url, and thumbnail_url
      const data = payload as {
        object_key?: string;
        photo_url?: string;
        thumbnail_url?: string;
        bucket_id?: string;
        thumbnail_key?: string;
        thumbnail_bucket_id?: string;
        [key: string]: unknown;
      };

      const objectKey = data.object_key as string | undefined;

      if (!objectKey) {
        Logger.log(
          "[WebSocketProvider] photo_processed received without object_key",
          payload,
        );
        return;
      }

      const update: MediaJobUpdate = {
        objectKey,
        photoUrl:
          (data.photo_url as string | undefined) ||
          (data.video_url as string | undefined),
        thumbnailUrl: data.thumbnail_url as string | undefined,
        bucketId: data.bucket_id as string | undefined,
        thumbnailKey: data.thumbnail_key as string | undefined,
        thumbnailBucketId: data.thumbnail_bucket_id as string | undefined,
      };

      Logger.log(
        "[WebSocketProvider] photo_processed update received:",
        update,
      );
      // Use object_key as key to store in state (only 1 item per message)
      setMediaJobUpdates((prev) => ({
        ...prev,
        [objectKey]: update,
      }));
    },
    onAccountCreation: (payload) => {
      Logger.log("Account creation update received:", payload);

      // Update raw progress data - let consumers transform it for their UI
      setProgress({
        stage: payload.step,
        status: payload.status,
        percentage: payload.progress_percentage ?? 0,
        message: payload.message, // Store backend message as-is
        details: payload.details,
      });

      // When completed, invalidate user query to update account_status
      if (payload.status === "completed" && payload.step === "completed") {
        setTimeout(() => {
          queryClient.invalidateQueries({ queryKey: ["currentUser"] });
        }, 1000);
      }
    },
    onUserStatus: (payload) => {
      Logger.log("User status update received:", payload);
      // Handle user status updates (e.g., account completion, status changes)
      // Invalidate user query to refresh user data
      queryClient.invalidateQueries({ queryKey: ["currentUser"] });
    },
    onNotification: (payload) => {
      Logger.log("Notification received:", payload);
      dispatchExportNotification(payload);
    },
    onProjectUpdate: (payload) => {
      Logger.log("Project update received:", payload);
      // Handle project updates
      // Could invalidate project queries, update project list, etc.
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onKeyplanCreated: (payload: KeyplanCreatedPayload) => {
      const newKeyplan = {
        id: payload.keyplan_id.toString(),
        project_id: payload.project_id,
        object_key: payload.object_key,
        created_at: payload.created_at,
        presigned_url: payload.presigned_url,
        level: payload.level,
        miscellaneous: {
          filename: payload.miscellaneous.filename,
        },
        thumbnail: payload.thumbnail,
      };
      const queryKey = [GET_KEY_PLAN, payload.project_id];
      queryClient.setQueryData(queryKey, (oldData: any) => {
        if (!oldData || !oldData.keyplans) {
          return { keyplans: [newKeyplan] };
        }
        const existingKeyplan = oldData.keyplans.find(
          (kp: any) => kp.id.toString() === payload.keyplan_id.toString(),
        );
        if (existingKeyplan) {
          return oldData;
        }
        const updatedData = {
          ...oldData,
          keyplans: [newKeyplan, ...oldData.keyplans],
        };
        updatedData.keyplans.sort((a: any, b: any) =>
          a.miscellaneous.filename.localeCompare(
            b.miscellaneous.filename,
            undefined,
            { numeric: true },
          ),
        );
        return updatedData;
      });
      setIsUploadingKeyplan(false);
    },
    onKeyplanMultiPageWarning: (payload: KeyplanMultiPagePayload) => {
      setIsUploadingKeyplan(false);
      Alert.alert(
        "Multi-page PDF detected",
        payload.message ||
          `"${payload.filename}" has ${payload.page_count} pages. Please upload single-page PDFs only.`,
        [{ text: "OK" }],
      );
    },
    onKeyplanReplaced: (payload: KeyplanReplacedPayload) => {
      const newKeyplan = {
        id: payload.keyplan_id.toString(),
        project_id: payload.project_id,
        object_key: payload.object_key,
        created_at: payload.created_at,
        presigned_url: payload.presigned_url,
        level: payload.level,
        miscellaneous: {
          filename: payload.miscellaneous.filename,
        },
        thumbnail: payload.thumbnail,
      };
      const queryKey = [GET_KEY_PLAN, payload.project_id];
      queryClient.setQueryData(queryKey, (oldData: any) => {
        if (!oldData || !oldData.keyplans) {
          queryClient.invalidateQueries({ queryKey });
          return oldData;
        }
        let replaced = false;
        const updatedData = {
          ...oldData,
          keyplans: oldData.keyplans.map((kp: any) => {
            if (kp.id.toString() === payload.old_keyplan_id.toString()) {
              replaced = true;
              return newKeyplan;
            }
            return kp;
          }),
        };
        if (!replaced) {
          updatedData.keyplans = [newKeyplan, ...updatedData.keyplans];
        }
        updatedData.keyplans.sort((a: any, b: any) =>
          a.miscellaneous.filename.localeCompare(
            b.miscellaneous.filename,
            undefined,
            { numeric: true },
          ),
        );
        return updatedData;
      });
      setIsUploadingKeyplan(false);
    },
    onProjectMemberAdded: (payload: ProjectMemberAddedPayload) => {
      Logger.log("Project member added received:", payload);
      queryClient.invalidateQueries({
        queryKey: [GET_USERS, payload.project_id],
      });
    },
    onProjectMemberRemoved: (payload: ProjectMemberRemovedPayload) => {
      Logger.log("Project member removed received:", payload);
      const isCurrentUser = payload.user_id === user?.user_uuid;
      if (isCurrentUser) {
        queryClient.setQueryData<GetProjectsResult>(
          [GET_PROJECTS_QUERY_KEY],
          (oldData) => {
            if (!oldData) return oldData;
            return {
              ...oldData,
              projects: oldData.projects.filter(
                (project) => project.jiraProjectId !== payload.project_id,
              ),
            };
          },
        );
      } else {
        queryClient.setQueryData(
          [GET_USERS, payload.project_id],
          (oldUsers: any) => {
            if (!oldUsers) return oldUsers;
            return oldUsers.filter((u: any) => u.user_uuid !== payload.user_id);
          },
        );
      }
    },
    onProjectInvitationReceived: (
      payload: ProjectInvitationReceivedPayload,
    ) => {
      Logger.log("Project invitation received:", payload);
      showToast(
        `${payload.inviter_name} invited you to join ${payload.project_key}!`,
        5000,
        "default",
      );
      queryClient.invalidateQueries({ queryKey: [GET_PROJECTS_QUERY_KEY] });
    },
    onUserAddedToChannel: (payload: UserAddedToChannelPayload) => {
      Logger.log("User added to channel received:", payload);
      queryClient.invalidateQueries({ queryKey: [GET_PROJECTS_QUERY_KEY] });
    },
    onError: (error) => {
      Logger.log("WebSocket error:", error);
      // Errors are logged but don't block the app
    },
  });

  // This component doesn't render anything
  return null;
};
