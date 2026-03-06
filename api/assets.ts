import axios from "./axios";
import type { Pin } from "./keyplans";
import { withSentryLog } from "./Logger";

export interface MediaContent {
  thumbnail_url?: string | null;
  bucket_id: string;
  created_at: string;
  filename: string;
  id: number;
  object_key: string;
  source_type: string;
  updated_at: string;
  url: string;
  created_by?: string;
  pin?: Pin; // Pin data if image has pin
}

export interface GetAssetsResponse {
  media_contents: MediaContent[];
}

export interface GetAssetsParams {
  projectId: string;
  fromDate: string;
  toDate: string;
  sort: string;
  size: number;
  page: number;
  createdBy: string;
}

/**
 * Validates and normalizes media content, ensuring thumbnail_url has a safe fallback.
 * Uses the main URL as fallback for missing thumbnails.
 */
const validateMediaContent = (content: MediaContent): MediaContent => {
  return {
    ...content,
    // Use main URL as fallback for missing thumbnail_url
    // This ensures we always have a valid image source to display
    thumbnail_url: content.thumbnail_url || content.url || "",
  };
};

export const getAssets = async (
  params: GetAssetsParams,
): Promise<GetAssetsResponse> => {
  const response = await axios.get<GetAssetsResponse>("/assets", {
    params,
  });

  // Validate and normalize each media content item
  return {
    ...response.data,
    media_contents: response.data.media_contents.map(validateMediaContent),
  };
};

export type MediaType = "image" | "media";

/**
 * Maps frontend media type to backend asset type.
 * Frontend uses "image" | "media", backend expects "photo" | "media".
 */
const mapMediaTypeToAssetType = (mediaType: MediaType): "photo" | "media" =>
  mediaType === "image" ? "photo" : "media";

export const deleteAsset = withSentryLog(
  async (assetId: string, mediaType: MediaType): Promise<void> => {
    const assetType = mapMediaTypeToAssetType(mediaType);
    await axios.delete(`/assets/${assetType}/${assetId}`);
  },
);
