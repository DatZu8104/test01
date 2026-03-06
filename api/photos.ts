import axios from "./axios";

export type PatchPhotoPinRequest =
  | {
      pinId: number;
      objectKey: string;
      cfImageId?: never;
      providerMediaId?: never;
    }
  | {
      pinId: number;
      cfImageId: string;
      objectKey?: never;
      providerMediaId?: never;
    }
  | {
      pinId: number;
      providerMediaId: string;
      objectKey?: never;
      cfImageId?: never;
    };

export interface PatchPhotoPinResponse {
  affectedRows?: number;
  [key: string]: unknown;
}

/**
 * Link an existing uploaded photo (by S3 object key or Cloudflare media ID) to a pin.
 */
export const patchPhotoPin = async (
  payload: PatchPhotoPinRequest,
): Promise<PatchPhotoPinResponse> => {
  const body: Record<string, unknown> = {
    pinId: payload.pinId,
  };

  if ("objectKey" in payload) {
    body.objectKey = payload.objectKey;
  } else if ("cfImageId" in payload) {
    body.cfImageId = payload.cfImageId;
  } else if ("providerMediaId" in payload) {
    body.providerMediaId = payload.providerMediaId;
  }

  const response = await axios.patch<PatchPhotoPinResponse>(
    "/photos/pin",
    body,
  );
  return response.data;
};
