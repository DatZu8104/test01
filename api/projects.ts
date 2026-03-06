import axios from "./axios";
import type { Invitation } from "./Invitations";
import { withSentryLog } from "./Logger";

export type Project = {
  id: string;
  name: string;
  projectKey: string;
  thumbnailUrl: string;
  sendbirdChannelIds: string[];
  autoInviteChannelIds?: string[];
  address: string;
  jiraProjectId: string;
  createdBy: string;
  createdAt?: string; // ISO date string of when the project was created
  updatedBy?: string; // User who last updated the project
  updatedAt?: string; // ISO date string of when the project was last updated
  acknowledge?: boolean; // Field from BE to indicate if invitation has been acknowledged
  invitation_id?: string; // Invitation ID for acknowledging the invitation
  inviteUrl?: string; // Fully qualified invite URL from backend
};

type UpdateProjectBody = {
  name?: string;
  address?: string;
  photo_id?: string;
};

type GetProjectsResponse = {
  id: string;
  jira_project_id: string;
  name: string;
  description: string;
  address: string;
  thumbnail_url: string;
  channel_ids: string[];
  auto_invite_channels?: string[] | string;
  public_channel_ids?: string[] | string;
  project_key: string;
  created_by: string;
  created_at?: string;
  updated_by?: string;
  updated_at?: string;
  acknowledge?: boolean;
  invitation_id?: string;
  invite_url?: string;
};

type UpdateProjectResponse = {
  message: string;
  project: {
    id: string;
    jira_project_id: string;
    name: string;
    address: string;
    thumbnail_url: string;
    channel_ids?: string[];
    project_key: string;
    created_by: string;
    updated_at: string;
  };
};

type CreateProjectBody = {
  name: string;
  address?: string;
  project_key: string;
  photo_id?: string;
};

type CreateProjectResponse = {
  jira_project_id: string;
  jira_project_key: string;
  jira_project_name: string;
  project_info: Omit<GetProjectsResponse, "photo_id">;
};

const parseChannelIds = (channelIds?: string[] | string): string[] => {
  try {
    if (Array.isArray(channelIds)) {
      return channelIds;
    }

    if (typeof channelIds === "string") {
      return JSON.parse(channelIds);
    }

    return [];
  } catch (error) {
    console.error(error);
    return [];
  }
};

export type GetProjectsResult = {
  projects: Project[];
  invitations: Invitation[];
};

export interface GetProjectsPaginatedParams {
  page?: number;
  size?: number;
}

/**
 * Pagination metadata from BE
 */
export interface PaginationInfo {
  total: number;
  page: number;
  size: number;
  total_pages: number;
}

export interface GetProjectsPaginatedResult {
  projects: Project[];
  invitations: Invitation[];
  pagination: PaginationInfo;
  hasMore: boolean;
}

const mapProjectResponse = (project: GetProjectsResponse): Project => ({
  id: project.id,
  name: project.name,
  thumbnailUrl: project.thumbnail_url,
  sendbirdChannelIds: parseChannelIds(project.channel_ids),
  autoInviteChannelIds: parseChannelIds(
    project.auto_invite_channels ?? project.public_channel_ids,
  ),
  address: project.address,
  jiraProjectId: project.jira_project_id,
  projectKey: project.project_key,
  createdBy: project.created_by,
  createdAt: project.created_at,
  updatedBy: project.updated_by,
  updatedAt: project.updated_at,
  acknowledge: project.acknowledge,
  invitation_id: project.invitation_id,
  inviteUrl: project.invite_url,
});

export const getProjects = withSentryLog(
  async (): Promise<GetProjectsResult> => {
    const response = await axios.get<{
      projects: GetProjectsResponse[];
      invitations: Invitation[];
    }>(`/projects`);

    return {
      projects: response.data?.projects?.map(mapProjectResponse) || [],
      invitations: response.data?.invitations || [],
    };
  },
);

export const getProjectsPaginated = withSentryLog(
  async (
    params: GetProjectsPaginatedParams = {},
  ): Promise<GetProjectsPaginatedResult> => {
    const { page = 1, size = 5 } = params;

    const response = await axios.get<{
      projects: GetProjectsResponse[];
      invitations: Invitation[];
      pagination: PaginationInfo;
    }>(`/projects`, {
      params: { page, size },
    });

    const projects = response.data?.projects?.map(mapProjectResponse) || [];
    const pagination = response.data?.pagination || {
      total: projects.length,
      page,
      size,
      total_pages: 1,
    };

    return {
      projects,
      invitations: response.data?.invitations || [],
      pagination,
      hasMore: pagination.page < pagination.total_pages,
    };
  },
);

export const addSendbirdChannelIds = withSentryLog(
  async (
    projectId: string,
    sendbirdChannelIds: string[],
    invitedUserIds: string[],
  ) => {
    const response = await axios.post(`/${projectId}/channel/add`, {
      list_channel_ids: sendbirdChannelIds,
      list_user_ids: invitedUserIds,
    });

    return response.data;
  },
);

export const enableProjectChannelAutoInvite = withSentryLog(
  async (projectId: string, channelId: string): Promise<void> => {
    await axios.put(
      `/projects/${projectId}/channels/${encodeURIComponent(
        channelId,
      )}/auto-invite`,
      {
        auto_invite: true,
      },
    );
  },
);

export const createProject = withSentryLog(
  async (body: CreateProjectBody): Promise<CreateProjectResponse> => {
    const response = await axios.post(`/projects`, body);
    return response.data;
  },
);

export const updateProject = withSentryLog(
  async (
    projectId: string,
    body: UpdateProjectBody,
  ): Promise<UpdateProjectResponse> => {
    const response = await axios.patch(`/projects/${projectId}`, body);
    return response.data;
  },
);

export const resetProjectInviteLink = withSentryLog(
  async (projectId: string): Promise<void> => {
    await axios.post(`/projects/${projectId}/invite-link/reset`);
  },
);
