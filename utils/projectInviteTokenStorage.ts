import Logger from "@/api/Logger";
import { mmkv } from "@/factory/mmkv";

const PROJECT_INVITE_TOKEN_STORAGE_KEY = "pending_project_invite_token";

export const savePendingProjectInviteToken = (token: string): void => {
  try {
    mmkv.set(PROJECT_INVITE_TOKEN_STORAGE_KEY, token);
  } catch (error) {
    Logger.error("Failed to save pending project invite token", error);
  }
};

export const getPendingProjectInviteToken = (): string | null => {
  try {
    return mmkv.getString(PROJECT_INVITE_TOKEN_STORAGE_KEY) ?? null;
  } catch (error) {
    Logger.error("Failed to read pending project invite token", error);
    return null;
  }
};

export const clearPendingProjectInviteToken = (): void => {
  try {
    mmkv.delete(PROJECT_INVITE_TOKEN_STORAGE_KEY);
  } catch (error) {
    Logger.error("Failed to clear pending project invite token", error);
  }
};
