import Constants from "expo-constants";

import { withSentryLog } from "./Logger";

/**
 * Google Street View Static API configuration
 */
const GOOGLE_MAPS_API_KEY =
  Constants.expoConfig?.extra?.GOOGLE_MAPS_API_KEY || "";
const STREET_VIEW_BASE_URL = "https://maps.googleapis.com/maps/api/streetview";

export interface StreetViewParams {
  address: string;
  size?: string; // e.g., "600x400"
  fov?: number; // Field of view (10-120 degrees, default 90)
  heading?: number; // 0-360 degrees
  pitch?: number; // -90 to 90 degrees
}

export interface StreetViewResult {
  imageUri: string;
  base64: string;
}

/**
 * Converts a Blob to base64 string
 */
const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      // Remove the data URL prefix (e.g., "data:image/jpeg;base64,")
      const base64 = result.split(",")[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

/**
 * Checks if Street View is available for a given address
 * Uses the Street View Metadata API
 */
export const checkStreetViewAvailability = withSentryLog(
  async (address: string): Promise<boolean> => {
    if (!GOOGLE_MAPS_API_KEY) {
      throw new Error("Google Maps API key is not configured");
    }

    if (!address || address.trim().length === 0) {
      return false;
    }

    const url = new URL(`${STREET_VIEW_BASE_URL}/metadata`);
    url.searchParams.append("location", address.trim());
    url.searchParams.append("key", GOOGLE_MAPS_API_KEY);
    url.searchParams.append("source", "outdoor");

    const response = await fetch(url.toString());
    const data = await response.json();

    // Street View is available if status is "OK"
    return data.status === "OK";
  },
);

/**
 * Fetches a Google Street View image for a given address
 * @param params Street View parameters
 * @returns Promise with image URI and base64 data
 */
export const fetchStreetViewImage = withSentryLog(
  async (params: StreetViewParams): Promise<StreetViewResult> => {
    if (!GOOGLE_MAPS_API_KEY) {
      throw new Error("Google Maps API key is not configured");
    }

    const {
      address,
      size = "600x600",
      fov = 120,
      heading = 270,
      pitch = 0,
    } = params;

    if (!address || address.trim().length === 0) {
      throw new Error("Address is required");
    }

    // First check if Street View is available for this address
    const isAvailable = await checkStreetViewAvailability(address);
    if (!isAvailable) {
      throw new Error("Street View imagery is not available for this address");
    }

    // Build the Street View API URL
    const url = new URL(STREET_VIEW_BASE_URL);
    url.searchParams.append("size", size);
    url.searchParams.append("location", address.trim());
    url.searchParams.append("fov", fov.toString());
    url.searchParams.append("heading", heading.toString());
    url.searchParams.append("pitch", pitch.toString());
    url.searchParams.append("key", GOOGLE_MAPS_API_KEY);
    url.searchParams.append("source", "outdoor");

    // Fetch the image
    const response = await fetch(url.toString());

    if (!response.ok) {
      throw new Error(`Failed to fetch Street View image: ${response.status}`);
    }

    // Convert to blob and then to base64
    const blob = await response.blob();

    // Check if the response is actually an image
    if (!blob.type.startsWith("image/")) {
      throw new Error("Invalid image format received from Street View API");
    }

    const base64 = await blobToBase64(blob);

    // Create data URI
    const imageUri = `data:${blob.type};base64,${base64}`;

    console.log("Street View image fetched successfully", {
      address,
      size: blob.size,
      type: blob.type,
    });

    return {
      imageUri,
      base64,
    };
  },
);
