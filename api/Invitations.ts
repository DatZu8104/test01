import axios from "./axios";
import { withSentryLog } from "./Logger";
export type Invitation = {
  id: number;
  project_id: number;
  project_key: string;
  thumbnail_url: string | null;
  name: string;
  acknowledge?: boolean;
  invitation_id?: string;
};

export type ProjectInvitation = {
  id: number;
  project_id: number;
  name: string;
  phone_number?: string;
  status: "pending" | "rejected" | "accepted" | "declined";
  thumbnail_url: string | null;
};

export type GetInvitationsResponse = {
  invitations: Invitation[];
};

export type InvitationApiResponse = {
  id: number;
  project_id: number;
  project: {
    project_key: string;
    thumbnail_url: string | null;
    name: string;
  };
  user_info: {
    display_name: string;
    phone_number: string;
    profile_url: string | null;
    email_address: string | null;
  } | null;
  phone_number?: string; // For pending invitations without user account
};

export type GetProjectInvitationsApiResponse = {
  invitations: InvitationApiResponse[];
};

export type UpdateInvitationStatusRequest = {
  status: "accepted" | "declined";
};

export interface AcknowledgeInvitationResponse {
  status?: "joined" | "already_member";
  project_id?: number | string;
  jira_project_id?: number | string;
  project_name?: string;
  channels_joined?: string[];
  project?: {
    id?: number | string;
    project_id?: number | string;
    jira_project_id?: number | string;
  };
}

export const getInvitations = withSentryLog(async (): Promise<Invitation[]> => {
  const response = await axios.get<GetInvitationsResponse>("/api/invitations");

  return response.data?.invitations || [];
});

export const updateInvitationStatus = withSentryLog(
  async (
    invitationId: number,
    status: "accepted" | "declined",
  ): Promise<void> => {
    await axios.patch(`/api/invitations/${invitationId}`, {
      status,
    });
  },
);

export const getProjectInvitations = withSentryLog(
  async (projectId: string): Promise<ProjectInvitation[]> => {
    // Fetch both pending and declined invitations with project_id filter
    const [pendingResponse, declinedResponse] = await Promise.all([
      axios.get<GetProjectInvitationsApiResponse>("/api/invitations", {
        params: { status: "pending", project_id: projectId },
      }),
      axios.get<GetProjectInvitationsApiResponse>("/api/invitations", {
        params: { status: "declined", project_id: projectId },
      }),
    ]);

    const pendingInvitations = (pendingResponse.data?.invitations || []).map(
      (inv): ProjectInvitation => ({
        id: inv.id,
        project_id: inv.project_id,
        name: inv.user_info?.display_name || inv.phone_number || "", // Use user's display name or phone number
        phone_number: inv.user_info?.phone_number || inv.phone_number || "",
        status: "pending" as const,
        thumbnail_url:
          inv.user_info?.profile_url || inv.project.thumbnail_url || null,
      }),
    );

    const declinedInvitations = (declinedResponse.data?.invitations || []).map(
      (inv): ProjectInvitation => ({
        id: inv.id,
        project_id: inv.project_id,
        name: inv.user_info?.display_name || inv.phone_number || "", // Use user's display name or phone number
        phone_number: inv.user_info?.phone_number || inv.phone_number || "",
        status: "rejected" as const, // Map "declined" to "rejected" for UI
        thumbnail_url:
          inv.user_info?.profile_url || inv.project.thumbnail_url || null,
      }),
    );

    return [...pendingInvitations, ...declinedInvitations];
  },
);

export const rescindInvitation = withSentryLog(
  async (invitationId: number): Promise<void> => {
    await axios.delete(`/api/invitations/${invitationId}`);
  },
);

export const acceptInviteLinkToken = withSentryLog(
  async (token: string): Promise<AcknowledgeInvitationResponse | undefined> => {
    const response = await axios.post<AcknowledgeInvitationResponse>(
      `/invite/${token}/accept`,
    );

    return response.data;
  },
);

export const acknowledgeInvitationById = withSentryLog(
  async (invitationId: string | number): Promise<void> => {
    await axios.post(`/invitations/${invitationId}/acknowledge`);
  },
);
