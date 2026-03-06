export interface KeyplanCreatedPayload {
  keyplan_id: number;
  project_id: string;
  object_key: string;
  created_at: string;
  presigned_url: string;
  level: number;
  miscellaneous: {
    filename: string;
  };
  thumbnail: string;
  status: string;
  message: string;
}

export interface KeyplanMultiPagePayload {
  user_id: string;
  project: string;
  filename: string;
  page_count: number;
  status: string;
  error: string;
  message: string;
  warning: boolean;
}

export interface KeyplanReplacedPayload {
  keyplan_id: number; // New keyplan ID
  old_keyplan_id: number;
  project_id: string;
  object_key: string;
  created_at: string;
  presigned_url: string;
  level: number;
  miscellaneous: {
    filename: string;
  };
  thumbnail: string;
  pins_remapped: number;
  status: string;
  message: string;
}

export interface ProjectMemberAddedPayload {
  project_id: number;
  user: {
    user_id: string;
    display_name: string;
    profile_url: string | null;
    role: string;
  };
  added_by: string;
  added_by_name: string;
}

export interface ProjectMemberRemovedPayload {
  project_id: string;
  user_id: string;
  display_name: string;
  removed_by: string;
  removed_by_name: string;
}

export interface ProjectInvitationReceivedPayload {
  project_id: number;
  name: string;
  inviter_id: string;
  inviter_name: string;
  jira_project_id: string;
  project_key: string;
  thumbnail_url: string;
}

export interface UserAddedToChannelPayload {
  channel_id: string;
  project_id: string;
  added_by: string;
  added_by_name: string;
  user: {
    user_id: string;
    display_name: string;
    profile_url: string | null;
  };
}
