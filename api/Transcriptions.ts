// api/Transcriptions.ts
import type { LanguageCode } from "@/constants/Languages";
import * as Localization from "expo-localization";
import Logger from "./Logger";

const WHISPER_MODEL = "whisper-1";
const MAX_PROXY_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB (API Gateway limit)
const TRANSCRIPTION_PROXY_URL = process.env.EXPO_PUBLIC_TRANSCRIPTION_API_URL;
const BLOCKED_REGIONS = ["HK", "CN"];

/**
 * Detects if user is in a region where OpenAI API is blocked
 */
const isInBlockedRegion = (): boolean => {
  try {
    const locales = Localization.getLocales();
    if (locales?.[0]?.regionCode) {
      if (BLOCKED_REGIONS.includes(locales[0].regionCode.toUpperCase())) {
        return true;
      }
    }
    return false;
  } catch (error) {
    Logger.log("[speechToText] Failed to detect region:", error);
    return false;
  }
};

// Cache region check
let cachedIsBlocked: boolean | null = null;

const isUserInBlockedRegion = (): boolean => {
  if (cachedIsBlocked === null) {
    cachedIsBlocked = isInBlockedRegion();
    Logger.log(
      `[speechToText] Region check: ${cachedIsBlocked ? "BLOCKED (using proxy)" : "OK (direct)"}`,
    );
  }
  return cachedIsBlocked;
};

export const speechToText = async (
  file: File | undefined,
  model: string = WHISPER_MODEL,
  inAppLanguage: LanguageCode | null = null,
  authToken?: string,
): Promise<string | undefined> => {
  try {
    if (!file || !file.type.includes("audio")) {
      return undefined;
    }

    // -------- Region check: Route through proxy for HK/China --------
    const isBlocked = isUserInBlockedRegion();

    if (isBlocked) {
      // Size check: Skip if > 5MB (API Gateway limit)
      if (file.size > MAX_PROXY_FILE_SIZE_BYTES) {
        Logger.log(
          `[speechToText] File too large for proxy (${(file.size / 1024 / 1024).toFixed(2)}MB)`,
        );
        return undefined;
      }
      return await transcribeViaProxy(file, inAppLanguage, authToken);
    }

    // -------- Direct OpenAI: For non-blocked regions (no size limit) --------
    // Try direct first, fallback to proxy if blocked (e.g., 403 error)
    try {
      return await transcribeDirectOpenAI(file, model, inAppLanguage);
    } catch (error) {
      // If blocked (403), retry with proxy (user might be on blocked network but device locale isn't set)
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      if (errorMessage.includes("403") || errorMessage.includes("Forbidden")) {
        Logger.log(
          `[speechToText] Direct OpenAI blocked (403), retrying via proxy...`,
        );
        // Check file size for proxy
        if (file.size > MAX_PROXY_FILE_SIZE_BYTES) {
          Logger.log(
            `[speechToText] File too large for proxy fallback (${(file.size / 1024 / 1024).toFixed(2)}MB)`,
          );
          return undefined;
        }
        return await transcribeViaProxy(file, inAppLanguage, authToken);
      }
      throw error;
    }
  } catch (error) {
    Logger.error("[speechToText] error", error);
    return undefined;
  }
};

// ============================================================
// Direct OpenAI (for non-blocked regions)
// ============================================================
const transcribeDirectOpenAI = async (
  file: File,
  model: string,
  inAppLanguage: LanguageCode | null,
): Promise<string | undefined> => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("model", model);
  formData.append("response_format", "verbose_json");
  if (inAppLanguage) {
    formData.append("language", inAppLanguage);
  }

  const response = await fetch(
    "https://api.openai.com/v1/audio/transcriptions",
    {
      method: "POST",
      body: formData,
      headers: {
        Authorization: `Bearer ${process.env.EXPO_PUBLIC_OPENAI_API_KEY}`,
      },
    },
  );

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const result = await response.json();
  const detected = result?.language || "";

  // Retry if detected language is malay and in-app language is English
  const shouldRetry = inAppLanguage === "en" && detected === "malay";
  if (shouldRetry) {
    const retryData = new FormData();
    retryData.append("file", file);
    retryData.append("model", model);
    retryData.append("language", "en");
    retryData.append("response_format", "text");
    retryData.append("temperature", "0");

    const retryResp = await fetch(
      "https://api.openai.com/v1/audio/transcriptions",
      {
        method: "POST",
        body: retryData,
        headers: {
          Authorization: `Bearer ${process.env.EXPO_PUBLIC_OPENAI_API_KEY}`,
        },
      },
    );

    if (!retryResp.ok) {
      throw new Error(`OpenAI API error: ${retryResp.status}`);
    }

    const corrected = await retryResp.text();
    return corrected?.trim();
  }

  return result.text;
};

// ============================================================
// Proxy via Lambda (for HK/China)
// ============================================================
const transcribeViaProxy = async (
  file: File,
  inAppLanguage: LanguageCode | null,
  authToken?: string,
): Promise<string | undefined> => {
  if (!TRANSCRIPTION_PROXY_URL) {
    Logger.log("[transcribeViaProxy] TRANSCRIPTION_PROXY_URL not configured");
    return undefined;
  }

  const formData = new FormData();
  formData.append("file", file);
  if (inAppLanguage) {
    formData.append("language", inAppLanguage);
  }

  const headers: Record<string, string> = {};
  if (authToken) {
    headers["Authorization"] = `Bearer ${authToken}`;
  }

  const response = await fetch(TRANSCRIPTION_PROXY_URL, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    Logger.error("[transcribeViaProxy] Proxy request failed", {
      status: response.status,
      error,
    });
    throw new Error(error.error || `Proxy request failed: ${response.status}`);
  }

  const result = await response.json();
  return result.text;
};
