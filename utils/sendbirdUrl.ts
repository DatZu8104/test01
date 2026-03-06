import { GetSendbirdSDK } from "@/factory";

/**
 * Create authorized URL from plainUrl by adding ekey
 *
 * Equivalent to old code:
 * ```javascript
 * const sb = SendBird.getInstance();
 * const authorizedUrl = `${plainUrl}?auth=${sb.ekey}`;
 * ```
 *
 * @param plainUrl - URL without ekey (plain URL)
 * @returns URL with ekey or plainUrl if SDK/ekey cannot be retrieved
 *
 * @example
 * ```typescript
 * import { getAuthorizedUrl } from "@/utils/sendbirdUrl";
 *
 * const plainUrl = "https://sendbird.com/file.jpg";
 * const authorizedUrl = getAuthorizedUrl(plainUrl);
 * // Result: "https://sendbird.com/file.jpg?auth=xxx"
 *
 * <Image source={{ uri: authorizedUrl }} />
 * ```
 */
export const getAuthorizedUrl = (plainUrl: string): string => {
  if (!plainUrl) {
    return plainUrl;
  }

  // Get SDK instance (equivalent to SendBird.getInstance())
  const sdk = GetSendbirdSDK();

  if (!sdk) {
    // If SDK is not available, return plainUrl
    // (may be rejected if file authentication is enabled)
    return plainUrl;
  }

  // Get ekey from SDK (equivalent to sb.ekey)
  const ekey = sdk.ekey;

  if (!ekey) {
    // If ekey is not available, return plainUrl
    return plainUrl;
  }

  // Create authorized URL (equivalent to `${plainUrl}?auth=${ekey}`)
  const authorizedUrl = `${plainUrl}?auth=${ekey}`;

  return authorizedUrl;
};

/**
 * Get ekey from Sendbird SDK
 *
 * @returns ekey string or null if cannot be retrieved
 *
 * @example
 * ```typescript
 * import { getSendbirdEkey } from "@/utils/sendbirdUrl";
 *
 * const ekey = getSendbirdEkey();
 * if (ekey) {
 *   // Use ekey
 * }
 * ```
 */
export const getSendbirdEkey = (): string | null => {
  const sdk = GetSendbirdSDK();
  if (!sdk) {
    return null;
  }
  return sdk.ekey;
};
