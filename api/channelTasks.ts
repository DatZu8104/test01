import axios from "./axios";
import { withSentryLog } from "./Logger";

// ==================== MIGRATION NOTE ====================
// This is the NEW backend API approach for channel-task linking.
// OLD approach: Task IDs stored in Sendbird channel metadata under "taskSuggestionIds" key
// NEW approach: Task-channel links stored in backend via these API endpoints
//
// During migration, both approaches are used simultaneously.
// After full migration, remove OLD metadata code from app/channel/[id]/index.tsx
// Search for "MIGRATION" comments to find all related code.
// ==================== MIGRATION NOTE END =================

export interface ChannelTaskData {
  id: string;
  issue_id: number | null;
  summary: string;
  status: string;
  priority: string | null;
  external_assignee: string | null;
  due_date: string | null;
}
export interface ChannelTaskLink {
  id: string;
  channel_id: string;
  jira_task_id: string;
  created_by: string;
  created_at: string;
  task: ChannelTaskData;
}

export interface ChannelTasksResponse {
  data: ChannelTaskLink[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    has_more: boolean;
  };
}

/**
 * Link a Jira task to a channel.
 * Replaces: updateTaskIdsToMeta()
 */
export const linkTaskToChannel = withSentryLog(
  async (channelId: string, jiraTaskId: string): Promise<ChannelTaskLink> => {
    const response = await axios.post<ChannelTaskLink>(
      `/channels/${encodeURIComponent(channelId)}/tasks`,
      { jira_task_id: jiraTaskId },
    );
    return response.data;
  },
);

/**
 * Unlink a task from a channel.
 */
export const unlinkTaskFromChannel = withSentryLog(
  async (channelId: string, taskLinkId: string): Promise<void> => {
    await axios.delete(
      `/channels/${encodeURIComponent(channelId)}/tasks/${encodeURIComponent(taskLinkId)}`,
    );
  },
);

/**
 * Get tasks linked to a channel.
 * Replaces: getTaskIdsFromMetadata() + useGetTaskByJQL() + retry logic
 */
export const getChannelTasks = withSentryLog(
  async (
    channelId: string,
    options: {
      status?: "all" | "incomplete" | "completed";
      limit?: number;
      offset?: number;
    } = {},
  ): Promise<ChannelTasksResponse> => {
    const params = new URLSearchParams();
    if (options.status) params.set("status", options.status);
    if (options.limit) params.set("limit", String(options.limit));
    if (options.offset) params.set("offset", String(options.offset));

    const queryString = params.toString();
    const response = await axios.get<ChannelTasksResponse>(
      `/channels/${encodeURIComponent(channelId)}/tasks${queryString ? `?${queryString}` : ""}`,
    );
    return response.data;
  },
);
