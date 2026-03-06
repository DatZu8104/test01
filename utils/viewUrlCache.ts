import { getViewUrl } from "@/api/s3";

type CacheEntry = {
  promise: Promise<{ url: string; thumbnail_url?: string }>;
  expiresAt: number;
};

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const cache = new Map<string, CacheEntry>();

const LANDING_PREFIXES = ["photos", "videos", "media"];

/**
 * Convert S3 object key from landing zone format to staging zone format.
 * Landing: `photos/{project}/{filename}` → Staging: `{project}/photos/{filename}`
 * Keys already in staging format are returned as-is.
 */
export const toStagingKey = (key: string): string => {
  const parts = key.split("/");
  if (parts.length >= 3 && LANDING_PREFIXES.includes(parts[0])) {
    const [type, project, ...rest] = parts;
    return `${project}/${type}/${rest.join("/")}`;
  }
  return key;
};

/**
 * Deduplicates concurrent getViewUrl calls for the same objectKey.
 * - Normalizes landing zone keys to staging format before calling the API.
 * - If a request for the same key is already in-flight, reuses the same promise.
 * - Caches successful results for 5 minutes to avoid repeated calls.
 */
export const getViewUrlCached = (
  objectKey: string,
  sourceType: "photo" | "media",
): Promise<{ url: string; thumbnail_url?: string }> => {
  const normalizedKey = toStagingKey(objectKey);
  const cacheKey = `${sourceType}:${normalizedKey}`;
  const existing = cache.get(cacheKey);

  if (existing && existing.expiresAt > Date.now()) {
    return existing.promise;
  }

  const promise = getViewUrl(normalizedKey, sourceType)
    .then((response) => {
      // Update expiry on success
      const entry = cache.get(cacheKey);
      if (entry && entry.promise === promise) {
        entry.expiresAt = Date.now() + CACHE_TTL_MS;
      }
      return response;
    })
    .catch((error) => {
      // Remove from cache on failure so next attempt retries
      const entry = cache.get(cacheKey);
      if (entry && entry.promise === promise) {
        cache.delete(cacheKey);
      }
      throw error;
    });

  cache.set(cacheKey, { promise, expiresAt: Date.now() + CACHE_TTL_MS });

  return promise;
};
