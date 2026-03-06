/* eslint-disable react-hooks/rules-of-hooks */
import Logger from "@/api/Logger";
import { CHANNEL_TYPE, DEFAULT_GROUP_NAME } from "@/constants";
import { Member } from "@/local_packages/chat/groupChannel";
import { useGroupChannel } from "@sendbird/uikit-chat-hooks";
import { useSendbirdChat } from "@sendbird/uikit-react-native";
import { useLocalSearchParams } from "expo-router";

// TODO: Rename this function to match with react hook rules
export function getChannelByChannelUrl() {
  const { id, startingPoint } = useLocalSearchParams();
  const channelUrl = id as string;
  const { sdk } = useSendbirdChat();
  const { channel } = useGroupChannel(sdk, channelUrl);
  return { channel, channelUrl, id, startingPoint };
}

export const generateFileName = (extension = "jpg") => {
  const randomString = Math.random().toString(36).substring(2, 8);
  return `Photo_${randomString}.${extension}`;
};

export const getChannelType = (
  channelData?: string,
): (typeof CHANNEL_TYPE)[keyof typeof CHANNEL_TYPE] => {
  try {
    if (channelData) {
      const data = JSON.parse(channelData);
      return data.channelType || CHANNEL_TYPE.GROUP;
    }
  } catch {
    // If parsing fails, default to GROUP
  }
  return CHANNEL_TYPE.GROUP;
};

/**
 * Gets the first left user name from cachedMetaData for DIRECT channels
 * @param cachedMetaData - The channel's cached metadata
 * @param channelData - The channel's data string (JSON) to check channel type
 * @returns The first left user's name, or empty string if not found or not DIRECT channel
 */
export const getLeftUserNameFromCachedMetaData = (
  cachedMetaData?: any,
  channelData?: string,
): string => {
  try {
    // Check if channel type is DIRECT
    const channelType = getChannelType(channelData);
    if (channelType !== CHANNEL_TYPE.DIRECT) {
      return "";
    }

    if (cachedMetaData?.left_users) {
      // Parse the JSON string first, then get first item from array
      const leftUsersArray = JSON.parse(cachedMetaData.left_users);
      if (Array.isArray(leftUsersArray) && leftUsersArray.length > 0) {
        return leftUsersArray[0];
      }
    }
  } catch (error) {
    Logger.error("Error parsing left_users:", error);
  }
  return "";
};

export const generateGroupChannelTitle = (
  members: Member[],
  memberCount: number,
  channelName: string,
  channelData?: string,
  currentUserId?: string,
  channelCachedMetaData?: any,
) => {
  // Parse channel data to check channel type
  const channelType = getChannelType(channelData);

  // For direct messages (1-1), show the other person's name
  if (channelType === CHANNEL_TYPE.DIRECT) {
    if (memberCount <= 1) {
      return getLeftUserNameFromCachedMetaData(
        channelCachedMetaData,
        channelData,
      );
    }

    const otherMember = members.find(
      (member) => member?.userId !== currentUserId,
    );
    return otherMember?.nickname || channelName;
  }

  // For group channels
  if (channelName.startsWith(DEFAULT_GROUP_NAME) || channelName === "") {
    const memberNames = members.map((member) => member?.nickname || "");

    if (memberCount >= 4) {
      return `${memberNames[0]}, ${memberNames[1]} & ${memberCount - 2} others`;
    }
    if (memberCount === 3) {
      return `${memberNames[0]}, ${memberNames[1]} & ${memberNames[2]}`;
    }
    if (memberCount === 2) {
      return `${memberNames[0]} & ${memberNames[1]}`;
    }
    if (memberCount === 1) {
      return memberNames[0];
    }
  }

  return channelName;
};

/**
 * Normalizes a phone number by removing spaces, dashes, and parentheses
 * @param phone - The phone number to normalize
 * @returns The normalized phone number
 */
export const normalizePhoneNumber = (phone: string): string => {
  return phone.replace(/[\s\-\(\)]/g, "");
};

/**
 * Checks if a phone number belongs to the current user
 * @param phoneNumber - The phone number to check
 * @param currentUserPhone - The current user's phone number
 * @returns True if the phone number belongs to the current user
 */
export const isCurrentUserPhoneNumber = (
  phoneNumber: string,
  currentUserPhone: string,
): boolean => {
  if (!phoneNumber || !currentUserPhone) return false;

  return (
    normalizePhoneNumber(phoneNumber) === normalizePhoneNumber(currentUserPhone)
  );
};

/**
 * Compares two semantic version strings
 * @param version1 - First version to compare
 * @param version2 - Second version to compare
 * @returns true if version1 > version2, false otherwise
 */
export const compareSemver = (version1: string, version2: string): boolean => {
  const v1Parts = version1.split(".").map(Number);
  const v2Parts = version2.split(".").map(Number);

  // Ensure both arrays have the same length by padding with zeros
  const maxLength = Math.max(v1Parts.length, v2Parts.length);
  while (v1Parts.length < maxLength) v1Parts.push(0);
  while (v2Parts.length < maxLength) v2Parts.push(0);

  for (let i = 0; i < maxLength; i++) {
    if (v1Parts[i] < v2Parts[i]) return false;
    if (v1Parts[i] > v2Parts[i]) return true;
  }

  return false; // versions are equal
};

export const jsonParseWithFallback = (
  jsonString: string,
  fallback: any = {},
): any => {
  try {
    return JSON.parse(jsonString);
  } catch {
    return fallback;
  }
};

// Re-export renderChannelAvatar from channelAvatar.tsx
export { renderChannelAvatar } from "./channelAvatar";
