import * as AppIntegrity from "@expo/app-integrity";
import { Platform } from "react-native";

import { ANDROID_CLOUD_PROJECT_NUMBER } from "@/constants/appIntegrity";
import axios from "./axios";
import Logger, { withSentryLog } from "./Logger";

export type User = {
  id: string;
  user_uuid: string;
  sendbird_user_id?: string;
  first_name: string;
  last_name: string;
  display_name: string;
  phone_number: string;
  profile_url: string | null;
  email_address: string | null;
  account_status: string | null;
  configurations?: {
    voiceLanguage?: boolean;
    messageLanguage?: string | null;
    secondLanguage?: string | null;
    inAppLanguage?: string | null;
    showTourGuide?: boolean;
  };
};

export const getUserByProjectId = withSentryLog(async (projectId: string) => {
  const response = await axios.get<{ users: User[] }>(`/project-user`, {
    params: {
      projectId,
    },
  });

  return (
    response.data?.users?.map((user) => ({
      ...user,
      id: user.user_uuid,
    })) || []
  );
});

export const deleteAccount = withSentryLog(async () => {
  const response = await axios.delete(`/account`);

  return response;
});

/**
 * Get Android Play Integrity token for account creation
 * EXPORTED so it can be pre-fetched in components
 */
export async function getAndroidIntegrityToken(): Promise<string | null> {
  if (Platform.OS !== "android") {
    return null;
  }

  try {
    try {
      await AppIntegrity.prepareIntegrityTokenProviderAsync(
        ANDROID_CLOUD_PROJECT_NUMBER,
      );
    } catch (error: any) {
      Logger.log("Integrity provider preparation:", error.message);
    }

    const requestHash = `account-creation-${Date.now()}-${Math.random()}`;
    const token = await AppIntegrity.requestIntegrityCheckAsync(requestHash);
    return token;
  } catch (error: any) {
    Logger.error("Failed to get Android integrity token", {
      message: error.message,
      code: error.code,
      error,
    });

    if (error.code === "ERR_APP_INTEGRITY_PROVIDER_INVALID") {
      try {
        await AppIntegrity.prepareIntegrityTokenProviderAsync(
          ANDROID_CLOUD_PROJECT_NUMBER,
        );
        const requestHash = `account-creation-${Date.now()}-${Math.random()}`;
        return await AppIntegrity.requestIntegrityCheckAsync(requestHash);
      } catch (retryError: any) {
        Logger.error("Failed to retry integrity token after provider refresh", {
          message: retryError.message,
          code: retryError.code,
        });
      }
    }

    return null;
  }
}

export interface CreateUserRequest {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email?: string;
  displayName: string;
  profileUrl?: string;
  configurations?: {
    messageLanguage?: string;
    secondLanguage?: string;
    showTourGuide?: boolean;
  };
  appAttestData?: {
    attestationObject: string;
    keyId: string;
    serverChallenge: string;
  };
  androidIntegrityToken?: string;
}

export const createUser = withSentryLog(
  async (user: CreateUserRequest): Promise<User> => {
    const requestBody: any = {
      first_name: user.firstName,
      last_name: user.lastName,
      phone_number: user.phoneNumber,
      display_name: user.displayName,
    };

    if (user.email) {
      requestBody.email = user.email;
    }

    if (user.profileUrl) {
      requestBody.profile_url = user.profileUrl;
    }

    if (user.configurations) {
      requestBody.configurations = {
        message_language: user.configurations.messageLanguage || null,
        second_language: user.configurations.secondLanguage || null,
      };
    }

    const headers: Record<string, string> = {};

    if (user.appAttestData && Platform.OS === "ios") {
      requestBody.appAttestData = {
        attestation_object: user.appAttestData.attestationObject,
        key_id: user.appAttestData.keyId,
        server_challenge: user.appAttestData.serverChallenge,
      };
      headers["os"] = "ios";
    }

    if (Platform.OS === "android") {
      headers["os"] = "android";
      if (user.androidIntegrityToken) {
        headers["os-token"] = user.androidIntegrityToken;
      }
    }

    const response = await axios.post<User>("/account", requestBody, {
      headers,
    });

    return response.data;
  },
);

export const getCurrentUser = withSentryLog(async () => {
  const response = await axios.get<User>(`/user`);

  return response.data;
});

export const updateUser = withSentryLog(async (user: Partial<User>) => {
  const response = await axios.patch<User>(`/user`, user);

  return response.data;
});

export type ExternalProjectUser = {
  id: number;
  first_name: string;
  last_name: string;
  display_name: string;
  email_address: string | null;
  user_uuid: string;
  phone_number: string;
  profile_url: string | null;
};

export const getExternalProjectUsers = withSentryLog(
  async (projectId: string) => {
    const response = await axios.get<{
      project_id: string;
      users: ExternalProjectUser[];
    }>(`/external-project-user`, {
      params: {
        projectId,
      },
    });

    return response.data?.users || [];
  },
);

export type Invitee = {
  type: "phone_number" | "user_uuid" | "email";
  value: string;
};

export type SendInvitationRequest = {
  project_id: number;
  project_name: string;
  invitees: Invitee[];
  channel_ids: string[];
};

export type RevokeInvitationRequest = {};

export const sendInvitation = withSentryLog(
  async (data: SendInvitationRequest) => {
    const response = await axios.post(`/api/invitation/send`, data);
    return response.data;
  },
);

export const revokeInvitation = withSentryLog(async (invitationId: number) => {
  const response = await axios.post(`/api/invitations/${invitationId}/revoke`);
  return response.data;
});

export const deleteInvitation = withSentryLog(async (invitationId: number) => {
  const response = await axios.delete(
    `/api/invitations/${invitationId}/delete`,
  );
  return response.data;
});

export const remindInvitation = withSentryLog(async (invitationId: number) => {
  const response = await axios.post(`/api/invitations/${invitationId}/remind`);
  return response.data;
});

export const removeUserFromProject = withSentryLog(
  async (projectId: string, userId: string) => {
    const encodedUserId = encodeURIComponent(userId);
    const response = await axios.delete(
      `/projects/${projectId}/users/${encodedUserId}`,
    );
    return response.data;
  },
);
