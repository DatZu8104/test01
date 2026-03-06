import axios from "./axios";
import { withSentryLog } from "./Logger";

/**
 * Photo item from search API response
 */
export type SearchPhoto = {
  id: number;
  type: "FILE" | "MESG";
  sender_user_id: string;
  sender_nickname: string;
  sender_profile_url: string | null;
  mention_type: string | null;
  mentioned_users: unknown[];
  created_at: string; // ISO date string
  message: string | null;
  url: string;
  filename: string;
  content_size: number | null;
  content_type: string;
  parent_message_id: number | null;
  channel_url: string;
  channel_name: string;
  presigned_url?: string; // Optional presigned URL from S3
  object_key?: string;
  bucket_id?: string;
  thumbnail_key?: string;
  thumbnail_bucket_id?: string;
  thumbnail_url?: string;
};

/**
 * Search API response
 */
export type SearchResponse = {
  keyplans: unknown[];
  tasks: unknown[];
  messages: unknown[];
  photos: SearchPhoto[];
  pins: unknown[];
};

export const search = withSentryLog(
  async (
    userId: string,
    projectId: string | undefined,
    query: string,
    keyplanId?: string,
  ) => {
    if (query === "" && (!keyplanId || keyplanId.length === 0)) {
      return {
        keyplans: [],
        tasks: [],
        messages: [],
        photos: [],
        pins: [],
      };
    }
    let url = `/search?projectId=${projectId ?? "10000"}&userId=${userId}&query=${query}`;
    if (keyplanId && keyplanId.length > 0) {
      url += `&keyplanId=${keyplanId}`;
    }
    const response = await axios.get<SearchResponse>(url);
    const data = response.data;

    return data;
  },
);
