import { MMKV } from "react-native-mmkv";

import Logger from "@/api/Logger";

// Dedicated MMKV instance for draft storage
const draftStorage = new MMKV({ id: "sendbird.drafts" });

// Constants
const DRAFT_KEY_PREFIX = "sendbird_draft_";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_DRAFT_LENGTH = 10000;

interface DraftData {
  text: string;
  timestamp: number;
}

/**
 * DraftManager - Manages message drafts for Sendbird channels
 *
 * Features:
 * - Persists drafts to MMKV storage
 * - 7-day expiration for stale drafts
 * - 10,000 character limit
 * - Device-specific (no cross-device sync)
 */
export const DraftManager = {
  /**
   * Get the storage key for a channel URL
   */
  getKey(channelUrl: string): string {
    return `${DRAFT_KEY_PREFIX}${channelUrl}`;
  },

  /**
   * Save a draft for a channel
   * - Clears draft if text is empty
   * - Truncates text if exceeding max length
   */
  save(channelUrl: string, text: string): void {
    try {
      if (!text || text.trim() === "") {
        this.clear(channelUrl);
        return;
      }

      // Truncate if exceeding max length
      const truncatedText =
        text.length > MAX_DRAFT_LENGTH
          ? text.substring(0, MAX_DRAFT_LENGTH)
          : text;

      const data: DraftData = {
        text: truncatedText,
        timestamp: Date.now(),
      };

      draftStorage.set(this.getKey(channelUrl), JSON.stringify(data));
    } catch (error) {
      Logger.error("DraftManager.save failed", error);
    }
  },

  /**
   * Load a draft for a channel
   * - Returns null if no draft exists
   * - Returns null and clears if draft is expired (>7 days)
   */
  load(channelUrl: string): string | null {
    try {
      const rawData = draftStorage.getString(this.getKey(channelUrl));
      if (!rawData) return null;

      const data: DraftData = JSON.parse(rawData);

      // Check expiration
      if (Date.now() - data.timestamp > SEVEN_DAYS_MS) {
        this.clear(channelUrl);
        return null;
      }

      return data.text;
    } catch (error) {
      Logger.error("DraftManager.load failed", error);
      return null;
    }
  },

  /**
   * Clear a draft for a specific channel
   */
  clear(channelUrl: string): void {
    try {
      draftStorage.delete(this.getKey(channelUrl));
    } catch (error) {
      Logger.error("DraftManager.clear failed", error);
    }
  },

  /**
   * Clear all drafts (used during logout)
   */
  clearAll(): void {
    try {
      const allKeys = draftStorage.getAllKeys();
      const draftKeys = allKeys.filter((key) =>
        key.startsWith(DRAFT_KEY_PREFIX),
      );

      draftKeys.forEach((key) => {
        draftStorage.delete(key);
      });
    } catch (error) {
      Logger.error("DraftManager.clearAll failed", error);
    }
  },

  /**
   * Check if a channel has a draft
   */
  hasDraft(channelUrl: string): boolean {
    return this.load(channelUrl) !== null;
  },

  /**
   * Get all channel URLs that have drafts
   */
  getAllDraftChannels(): string[] {
    try {
      const allKeys = draftStorage.getAllKeys();
      const draftKeys = allKeys.filter((key) =>
        key.startsWith(DRAFT_KEY_PREFIX),
      );

      // Filter to only include non-expired drafts
      return draftKeys
        .map((key) => key.replace(DRAFT_KEY_PREFIX, ""))
        .filter((channelUrl) => this.hasDraft(channelUrl));
    } catch (error) {
      Logger.error("DraftManager.getAllDraftChannels failed", error);
      return [];
    }
  },
};

export default DraftManager;
