// api/anthropicApi.ts
import Logger from "@/api/Logger";
import Constants from "expo-constants";
import * as Localization from "expo-localization";

// Endpoints
const LAMBDA_PROXY_ENDPOINT =
  process.env.EXPO_PUBLIC_ANTHROPIC_LAMBDA_PROXY_URL || "";
const ANTHROPIC_API_ENDPOINT = "https://api.anthropic.com/v1/messages";

// Regions where Anthropic API is blocked
const BLOCKED_REGIONS = ["HK", "CN", "MO"];

interface AnthropicMessage {
  role: "user" | "assistant";
  content: string;
}

interface AnthropicRequest {
  model: string;
  max_tokens: number;
  temperature?: number;
  messages: AnthropicMessage[];
}

interface AnthropicResponse {
  id: string;
  type: "message";
  role: "assistant";
  content: { type: "text"; text: string }[];
  model: string;
  stop_reason: string;
  usage: { input_tokens: number; output_tokens: number };
  error?: { message: string; type: string };
}

/**
 * Detects if user is in a region where Anthropic API is blocked
 */
export const isInBlockedRegion = (): boolean => {
  try {
    // Check device region setting only
    const locales = Localization.getLocales();
    if (locales?.[0]?.regionCode) {
      if (BLOCKED_REGIONS.includes(locales[0].regionCode.toUpperCase())) {
        return true;
      }
    }

    return false;
  } catch (error) {
    Logger.log("Failed to detect region:", error);
    return false;
  }
};

// Cache region check
let cachedIsBlocked: boolean | null = null;

export const isUserInBlockedRegion = (): boolean => {
  if (cachedIsBlocked === null) {
    cachedIsBlocked = isInBlockedRegion();
    // Logger.log(`[Anthropic] Region check: ${cachedIsBlocked ? "BLOCKED (using proxy)" : "OK (direct)"}`);
  }
  return cachedIsBlocked;
};

export const clearRegionCache = (): void => {
  cachedIsBlocked = null;
};

/**
 * Sends request to Anthropic API with automatic routing and timing
 */
export const sendAnthropicRequest = async (
  request: AnthropicRequest,
  authToken?: string,
): Promise<AnthropicResponse> => {
  const startTime = performance.now();

  const useProxy = isUserInBlockedRegion();

  // Try direct first if not in blocked region
  if (!useProxy) {
    try {
      const result = await makeAnthropicRequest(request, "direct", startTime);
      return result;
    } catch (error) {
      // If 403, retry with proxy (user might be on blocked network)
      if (error instanceof Error && error.message.includes("403")) {
        Logger.log("[Anthropic] Direct blocked (403), retrying via proxy...");
        return await makeAnthropicRequest(
          request,
          "proxy",
          startTime,
          authToken,
        );
      }
      throw error;
    }
  }

  // Use proxy directly for blocked regions
  return await makeAnthropicRequest(request, "proxy", startTime, authToken);
};

const makeAnthropicRequest = async (
  request: AnthropicRequest,
  route: "direct" | "proxy",
  startTime: number,
  authToken?: string,
): Promise<AnthropicResponse> => {
  const endpoint =
    route === "proxy" ? LAMBDA_PROXY_ENDPOINT : ANTHROPIC_API_ENDPOINT;

  if (route === "proxy" && !LAMBDA_PROXY_ENDPOINT) {
    throw new Error("Lambda proxy URL not configured");
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "anthropic-version": "2023-06-01",
  };

  if (route === "direct") {
    const apiKey = Constants.expoConfig?.extra?.ANTHROPIC_API_KEY || "";
    if (!apiKey) throw new Error("Anthropic API key not configured");
    headers["x-api-key"] = apiKey;
  } else {
    if (authToken) {
      headers["Authorization"] = `Bearer ${authToken}`;
    }
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(request),
  });

  const durationMs = Math.round(performance.now() - startTime);

  if (!response.ok) {
    Logger.error(
      `[Anthropic] ${route} error (${durationMs}ms):`,
      response.status,
    );
    throw new Error(`Anthropic API error: ${response.status}`);
  }

  const data: AnthropicResponse = await response.json();

  if (data.error) {
    Logger.error(`[Anthropic] API error (${durationMs}ms):`, data.error);
    throw new Error(data.error.message || "Anthropic API error");
  }

  Logger.log(`[Anthropic] ${route} request completed in ${durationMs}ms`);
  return data;
};
