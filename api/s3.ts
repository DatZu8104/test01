import axiosS3 from "axios";
import Constants from "expo-constants";
import axios from "./axios";
import Logger, { withSentryLog } from "./Logger";

type S3FileType = {
  url: string;
};

type ProjectThumbnailResponse = {
  url: string;
  object_key: string;
};

interface S3PresignedResult {
  filename: string;
  success: boolean;
  presignedUrl: string;
  fields: Record<string, string>;
}

interface S3MultiUploadResponse {
  message: string;
  total: number;
  successful: number;
  failed: number;
  results: S3PresignedResult[];
}

interface CloudflareResponseInfo {
  code?: number;
  message?: string;
}

interface CloudflareDirectUploadApiResponse {
  success?: boolean;
  errors?: CloudflareResponseInfo[];
  result?: {
    id?: string;
    uploadURL?: string;
  };
}

export interface CloudflareUploadResult {
  cf_image_id: string;
}

export interface S3UploadMetadata {
  createdby?: string;
  message?: string;
  galleryId?: string;
  taskId?: string;
  [key: string]: string | undefined;
}

const getCloudflareAccountId = (): string => {
  const accountId =
    Constants.expoConfig?.extra?.CLOUDFLARE_IMAGES_ACCOUNT_ID?.trim() ||
    process.env.CLOUDFLARE_IMAGES_ACCOUNT_ID?.trim();
  if (!accountId) {
    throw new Error(
      "Missing Cloudflare account ID env (CLOUDFLARE_IMAGES_ACCOUNT_ID)",
    );
  }

  return accountId;
};

const getCloudflareApiToken = (): string => {
  const apiToken =
    Constants.expoConfig?.extra?.CLOUDFLARE_API_TOKEN?.trim() ||
    process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!apiToken) {
    throw new Error("Missing Cloudflare API token env.");
  }

  return apiToken;
};

export const getS3FileByKey = withSentryLog(async (key: string) => {
  const response = await axios.get<S3FileType>(`/s3`, {
    params: {
      key,
    },
    headers: {
      "Content-Type": "text/plain",
    },
  });
  return response.data;
});

export const uploadFileToS3 = withSentryLog(
  async ({
    content,
    resourceType,
    fileName,
    project,
    photos,
    pinId,
    metaData,
  }: {
    resourceType: "keyplan" | "pinImage" | "image";
    content: string;
    fileName: string;
    project: string;
    photos?: { filename: string }[];
    pinId?: string;
    metaData: S3UploadMetadata;
  }) => {
    try {
      const response = await axios.put(
        `/s3`,
        {
          uploadType: "formData",
          resourceType,
          project,
          photos,
          filename: fileName,
          pinId: pinId || "",
          metadata: metaData,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
          timeout: 10000,
        },
      );
      const { url, fields } = response.data;

      const formData = new FormData();
      Object.entries(fields).forEach(([key, value]) => {
        formData.append(key, value as string);
      });

      formData.append("file", {
        uri: content,
        type: "image/jpeg",
        name: fileName,
      } as unknown as Blob);

      const s3Client = axiosS3.create();
      await s3Client.post(url, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      // Return data from API backend response, not S3 response
      // S3 response is typically empty or XML, we need object_key and url from backend
      return {
        object_key: fields.key,
      };
    } catch (error) {
      console.error("Upload failed:", error);
      throw error;
    }
  },
);

export const uploadMultipleFilesToS3 = withSentryLog(
  async ({
    files,
    resourceType,
    project,
    metaData,
  }: {
    files: { content: string; fileName: string }[];
    resourceType: "image";
    project: string;
    metaData: S3UploadMetadata;
  }): Promise<{ object_key: string; fileName: string }[]> => {
    const response = await axios.put<S3MultiUploadResponse>(
      `/s3`,
      {
        uploadType: "formData",
        resourceType,
        project,
        photos: files.map((f) => ({ filename: f.fileName })),
        metadata: metaData,
      },
      {
        headers: { "Content-Type": "application/json" },
        timeout: 15000,
      },
    );

    const { results } = response.data;
    const s3Client = axiosS3.create();

    const uploadResults = await Promise.all(
      results.map(async (presigned) => {
        if (!presigned.success) {
          Logger.error(
            `[S3] Presigned URL failed for ${presigned.filename}`,
            new Error(`Presigned URL failed for ${presigned.filename}`),
          );
          return null;
        }

        const file = files.find((f) => f.fileName === presigned.filename);
        if (!file) return null;

        try {
          const formData = new FormData();
          Object.entries(presigned.fields).forEach(([key, value]) => {
            formData.append(key, value as string);
          });
          formData.append("file", {
            uri: file.content,
            type: "image/jpeg",
            name: file.fileName,
          } as unknown as Blob);

          await s3Client.post(presigned.presignedUrl, formData, {
            headers: { "Content-Type": "multipart/form-data" },
          });

          return {
            object_key: presigned.fields.key,
            fileName: presigned.filename,
          };
        } catch (error) {
          Logger.error(
            `[S3] Upload to S3 failed for ${presigned.filename}`,
            error instanceof Error ? error : new Error(String(error)),
          );
          return null;
        }
      }),
    );

    return uploadResults.filter(
      (r): r is { object_key: string; fileName: string } => r !== null,
    );
  },
);

export const uploadImageToCloudflare = withSentryLog(
  async ({
    content,
    resourceType,
    fileName,
    project,
    pinId,
    metaData,
  }: {
    resourceType: "pinImage" | "image";
    content: string;
    fileName: string;
    project: string;
    pinId?: string;
    metaData: S3UploadMetadata;
  }): Promise<CloudflareUploadResult> => {
    try {
      const accountId = getCloudflareAccountId();
      const apiToken = getCloudflareApiToken();
      const directUploadApiUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/images/v2/direct_upload`;
      const imageMetadata = {
        ...(metaData || {}),
        resourceType,
        project,
        ...(pinId ? { pinId } : {}),
      };

      const createUploadFormData = new FormData();
      createUploadFormData.append("requireSignedURLs", "false");
      createUploadFormData.append("metadata", JSON.stringify(imageMetadata));
      if (metaData?.createdby) {
        createUploadFormData.append("creator", metaData.createdby);
      }

      const uploadClient = axiosS3.create();
      const directUploadResponse =
        await uploadClient.post<CloudflareDirectUploadApiResponse>(
          directUploadApiUrl,
          createUploadFormData,
          {
            headers: {
              Authorization: `Bearer ${apiToken}`,
              "Content-Type": "multipart/form-data",
            },
            timeout: 10000,
          },
        );

      const directUploadErrors = directUploadResponse.data.errors
        ?.map((item) => item.message)
        .filter((message): message is string => Boolean(message))
        .join(", ");
      const uploadUrl = directUploadResponse.data.result?.uploadURL?.trim();
      const cfImageId = directUploadResponse.data.result?.id?.trim();

      if (!directUploadResponse.data.success) {
        throw new Error(
          `Cloudflare direct upload creation failed${directUploadErrors ? `: ${directUploadErrors}` : ""}`,
        );
      }

      if (!uploadUrl || !cfImageId) {
        throw new Error(
          "Cloudflare direct upload response missing upload URL or image ID",
        );
      }

      const fileUploadFormData = new FormData();
      fileUploadFormData.append("file", {
        uri: content,
        type: "image/jpeg",
        name: fileName,
      } as unknown as Blob);
      await uploadClient.post(uploadUrl, fileUploadFormData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout: 30000,
      });

      return {
        cf_image_id: cfImageId,
      };
    } catch (error) {
      Logger.error("[Cloudflare] Failed to upload image", error);
      throw error;
    }
  },
);

// Upload project thumbnail to S3
export const uploadProjectThumbnail = withSentryLog(
  async ({
    content,
    fileName,
    project,
  }: {
    content: string; // Base64 string
    fileName: string;
    project: string;
  }): Promise<ProjectThumbnailResponse> => {
    try {
      const response = await axios.put(
        `/s3`,
        {
          uploadType: "base64",
          resourceType: "projectThumbnail",
          project,
          filename: fileName,
          content,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
          timeout: 10000,
        },
      );

      return response.data;
    } catch (error) {
      throw error;
    }
  },
);

// Get photo by object key
export const getPhotoByObjectKey = withSentryLog(
  async (objectKey: string): Promise<any> => {
    try {
      const response = await axios.get(`/photo`, {
        params: {
          object_key: objectKey,
        },
      });

      return response.data;
    } catch (error) {
      throw error;
    }
  },
);

// Get view URL for media (image or video) by object_key
// Used to refresh expired URLs (7 days expiry)
export const getViewUrl = withSentryLog(
  async (
    objectKey: string,
    sourceType: "photo" | "media",
  ): Promise<{ url: string; thumbnail_url?: string }> => {
    try {
      const response = await axios.get<{
        url: string;
        thumbnail_url?: string;
      }>(`/view/url`, {
        params: {
          object_key: objectKey,
          sourceType,
        },
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },
);

type ProfilePictureResponse = {
  url: string;
  object_key: string;
};

// Upload profile picture during account registration
// Note: This is used before the user account exists in our backend
export const uploadProfilePicture = withSentryLog(
  async ({
    content,
    fileName,
  }: {
    content: string; // File URI from ImagePicker
    fileName: string;
  }): Promise<ProfilePictureResponse> => {
    try {
      // Get presigned URL for profile picture upload
      const response = await axios.put(
        `/s3`,
        {
          uploadType: "formData",
          resourceType: "image",
          filename: fileName,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
          timeout: 10000,
        },
      );

      const { url, fields, object_key } = response.data;

      const formData = new FormData();
      Object.entries(fields).forEach(([key, value]) => {
        formData.append(key, value as string);
      });

      formData.append("file", {
        uri: content,
        type: "image/jpeg",
        name: fileName,
      } as unknown as Blob);

      const s3Client = axiosS3.create();
      await s3Client.post(url, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      // Return the object key which can be used to construct the profile URL
      return {
        url: `${url}${object_key}`,
        object_key: object_key,
      };
    } catch (error) {
      throw error;
    }
  },
);
