import axios from "./axios";

export type AppVersion = {
  id: number;
  platform: "ios" | "android";
  minimum_version: string;
  latest_version: string;
  force_update: boolean;
  message: string | null;
  created_at: string;
  updated_at: string;
  configurations?: {
    whisper_model: string;
    anthropic_model: string;
  };
};

export type AppVersionsResponse = {
  app_versions: AppVersion[];
  count: number;
};

export const getAppVersions = async (platform: "ios" | "android") => {
  const response = await axios.get<AppVersionsResponse>("/app-versions", {
    params: {
      platform,
    },
  });
  return response.data;
};
