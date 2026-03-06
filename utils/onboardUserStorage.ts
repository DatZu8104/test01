import Logger from "@/api/Logger";
import { mmkv } from "@/factory/mmkv";
import type * as ExpoImagePicker from "expo-image-picker";

const ONBOARD_USER_STORAGE_KEY = "onboard_user";

export interface OnboardUser {
  avatar: ExpoImagePicker.ImagePickerAsset | undefined;
  fullName: string | undefined;
  displayName: string | undefined;
}

const defaultOnboardUser: OnboardUser = {
  avatar: undefined,
  fullName: undefined,
  displayName: undefined,
};

/**
 * Save onboard user data to MMKV storage
 */
export const saveOnboardUser = (user: Partial<OnboardUser>): void => {
  try {
    const current = getOnboardUser();
    const updated: OnboardUser = {
      ...current,
      ...user,
    };
    mmkv.set(ONBOARD_USER_STORAGE_KEY, JSON.stringify(updated));
  } catch (error) {
    Logger.error("Error saving onboard user to storage:", error);
  }
};

/**
 * Get onboard user data from MMKV storage
 */
export const getOnboardUser = (): OnboardUser => {
  try {
    const data = mmkv.getString(ONBOARD_USER_STORAGE_KEY);
    if (data) {
      const parsed = JSON.parse(data) as OnboardUser;
      return {
        ...defaultOnboardUser,
        ...parsed,
      };
    }
  } catch (error) {
    Logger.error("Error getting onboard user from storage:", error);
  }
  return defaultOnboardUser;
};

/**
 * Clear onboard user data from MMKV storage
 */
export const clearOnboardUser = (): void => {
  try {
    mmkv.delete(ONBOARD_USER_STORAGE_KEY);
  } catch (error) {
    Logger.error("Error clearing onboard user from storage:", error);
  }
};
