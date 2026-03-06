import Constants from "expo-constants";

export type CloudflareImageVariant = "full" | "thumb";

const CLOUDFLARE_IMAGE_DELIVERY_URL = "https://imagedelivery.net";
const pickFirstNonEmptyString = (...values: unknown[]): string | null => {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
};

export const getCloudflareAccountHash = (): string | null => {
  return pickFirstNonEmptyString(
    Constants.expoConfig?.extra?.CLOUDFLARE_ACCOUNT_HASH,
    process.env.CLOUDFLARE_ACCOUNT_HASH,
  );
};

export const buildCloudflareImageUrl = (
  accountHash: string,
  imageId: string,
  variant: CloudflareImageVariant,
): string => {
  const normalizedHash = accountHash.trim();
  const normalizedImageId = imageId.trim();
  return `${CLOUDFLARE_IMAGE_DELIVERY_URL}/${normalizedHash}/${normalizedImageId}/${variant}`;
};

export const buildRequiredCloudflareImageUrls = (
  imageId: string,
): { photoUrl: string; thumbnailUrl: string } => {
  const accountHash = getCloudflareAccountHash();
  if (!accountHash) {
    throw new Error("Missing Cloudflare account hash env");
  }

  return {
    photoUrl: buildCloudflareImageUrl(accountHash, imageId, "full"),
    thumbnailUrl: buildCloudflareImageUrl(accountHash, imageId, "thumb"),
  };
};
