import axios from "./axios";
import { withSentryLog } from "./Logger";

export interface AddUserToChannelRequest {
  user_uuid: string;
  jira_project_id: string;
}

export interface AddUserToChannelResponse {
  message: string;
  channel_id: string;
  user_uuid: string;
  jira_project_id: string;
}

export interface RemoveUserFromChannelResponse {
  message: string;
  channel_id: string;
  user_uuid: string;
  project_id: string;
}

/**
 * Adds a user to a specific channel
 * @param channelId - The Sendbird channel ID (format: sendbird_group_channel_{numeric_id}_{hex_string})
 * @param data - Request body containing user_uuid and jira_project_id
 * @returns Response indicating success
 */
export const addUserToChannel = withSentryLog(
  async (
    channelId: string,
    data: AddUserToChannelRequest,
  ): Promise<AddUserToChannelResponse> => {
    const response = await axios.post<AddUserToChannelResponse>(
      `/channels/${channelId}/users`,
      data,
    );
    return response.data;
  },
);

/**
 * Removes a user from a specific channel
 * @param channelId - The Sendbird channel ID
 * @param userUuid - The UUID of the user to remove from the channel
 * @returns Response indicating success
 */
export const removeUserFromChannel = withSentryLog(
  async (
    channelId: string,
    userUuid: string,
  ): Promise<RemoveUserFromChannelResponse> => {
    // URL encode the user_uuid to handle special characters like |
    const encodedUserUuid = encodeURIComponent(userUuid);
    const response = await axios.delete<RemoveUserFromChannelResponse>(
      `/channels/${channelId}/users/${encodedUserUuid}`,
    );
    return response.data;
  },
);
