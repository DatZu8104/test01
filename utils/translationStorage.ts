import { mmkv } from "@/factory/mmkv";

const STORAGE_KEY = "message_translations";

export interface MessageTranslation {
  translations: Record<string, string>;
  originalText: string;
  timestamp: number;
}

export interface ChannelTranslations {
  [messageId: string]: MessageTranslation;
}

export interface TranslationsStorage {
  [channelId: string]: ChannelTranslations;
}

/**
 * Save translation for a message
 */
export const saveTranslation = (
  channelId: string,
  messageId: string,
  translations: Record<string, string>,
  originalText: string,
): void => {
  try {
    const storage = getTranslationsStorage();

    if (!storage[channelId]) {
      storage[channelId] = {};
    }

    storage[channelId][messageId] = {
      translations,
      originalText,
      timestamp: Date.now(),
    };

    mmkv.set(STORAGE_KEY, JSON.stringify(storage));
  } catch (error) {
    console.error("Error saving translation:", error);
  }
};

/**
 * Get translation for a message
 */
export const getTranslation = (
  channelId: string,
  messageId: string,
): MessageTranslation | null => {
  try {
    const storage = getTranslationsStorage();
    return storage[channelId]?.[messageId] || null;
  } catch (error) {
    console.error("Error getting translation:", error);
    return null;
  }
};

/**
 * Get translation for a specific language
 * Returns null if the message has been edited (originalText differs from currentMessageText)
 * to ensure edit-safety of cached translations
 */
export const getTranslationForLanguage = (
  channelId: string,
  messageId: string,
  language: string,
  currentMessageText: string,
): string | null => {
  const translation = getTranslation(channelId, messageId);
  if (!translation) return null;

  // Check if originalText has changed (message is edited)
  // If originalText is different from current message, do not use cached translation
  if (translation.originalText !== currentMessageText) {
    return null;
  }

  return translation.translations[language] || null;
};

/**
 * Check if message has translation
 */
export const hasTranslation = (
  channelId: string,
  messageId: string,
): boolean => {
  return getTranslation(channelId, messageId) !== null;
};

/**
 * Check if message has translation for a specific language
 */
export const hasTranslationForLanguage = (
  channelId: string,
  messageId: string,
  language: string,
  currentMessageText: string,
): boolean => {
  const translation = getTranslation(channelId, messageId);
  if (!translation) return false;

  // If message is edited (originalText different from currentText), do not use cached translation
  if (translation.originalText !== currentMessageText) {
    return false;
  }

  return !!translation.translations[language];
};

/**
 * Delete translation for a message (when message is edited)
 */
export const deleteTranslation = (
  channelId: string,
  messageId: string,
): void => {
  try {
    const storage = getTranslationsStorage();
    if (storage[channelId]?.[messageId]) {
      delete storage[channelId][messageId];
      mmkv.set(STORAGE_KEY, JSON.stringify(storage));
    }
  } catch (error) {
    console.error("Error deleting translation:", error);
  }
};

/**
 * Delete all translations for a channel
 */
export const deleteChannelTranslations = (channelId: string): void => {
  try {
    const storage = getTranslationsStorage();
    if (storage[channelId]) {
      delete storage[channelId];
      mmkv.set(STORAGE_KEY, JSON.stringify(storage));
    }
  } catch (error) {
    console.error("Error deleting channel translations:", error);
  }
};

/**
 * Get all translations storage
 */
const getTranslationsStorage = (): TranslationsStorage => {
  try {
    const data = mmkv.getString(STORAGE_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch (error) {
    console.error("Error parsing translations storage:", error);
  }
  return {};
};
