import * as FileSystem from "expo-file-system";
import ReactNativeBlobUtil from "react-native-blob-util";
import { Video, getVideoMetaData } from "react-native-compressor";

import Logger from "./Logger";

type PresignedUploadResponse = {
  upload_url: string;
  upload_fields: {
    [key: string]: string;
  };
  video_uuid: string;
  object_key?: string;
  url?: string;
};

/**
 * Get file size in MB from a file path
 * @param filePath - The path to the file (with or without file:// prefix)
 * @returns The file size in MB
 */
const getFileSizeInMB = async (filePath: string): Promise<number> => {
  try {
    // Try FileSystem first
    let fileInfo = await FileSystem.getInfoAsync(filePath);

    // If FileSystem fails, try with file:// prefix
    if (!fileInfo.exists) {
      const filePathWithPrefix = filePath.startsWith("file://")
        ? filePath
        : `file://${filePath}`;
      fileInfo = await FileSystem.getInfoAsync(filePathWithPrefix);
    }

    // If still doesn't exist, try without file:// prefix
    if (!fileInfo.exists) {
      const filePathWithoutPrefix = filePath.replace("file://", "");
      fileInfo = await FileSystem.getInfoAsync(filePathWithoutPrefix);
    }

    if (!fileInfo.exists) {
      throw new Error(`File does not exist at: ${filePath}`);
    }

    const sizeInMB = fileInfo.size / (1024 * 1024); // Convert bytes to MB
    console.log(
      `📏 File size check: ${sizeInMB.toFixed(2)} MB for path: ${filePath}`,
    );
    return sizeInMB;
  } catch (error) {
    console.error("❌ Error getting file size:", error);
    return 0;
  }
};

/**
 * Get video duration in seconds
 * @param inputPath - The path to the video file
 * @returns The video duration in seconds
 */
const getVideoDuration = async (inputPath: string): Promise<number> => {
  try {
    console.log("⏱️ Retrieving video duration...");
    console.log("⏱️ Input path for metadata:", inputPath);

    // Try to get metadata with original path
    let metadata;
    try {
      metadata = await getVideoMetaData(inputPath);
    } catch (error) {
      console.error("⚠️ Error getting metadata with original path:", error);
      console.log(
        "⚠️ Failed to get metadata with original path, trying normalized path...",
      );
      // Try with file:// prefix
      const normalizedPath = inputPath.startsWith("file://")
        ? inputPath
        : `file://${inputPath}`;
      metadata = await getVideoMetaData(normalizedPath);
    }

    const duration = metadata.duration;
    console.log(`⏱️ Video duration: ${duration.toFixed(2)} seconds`);
    return duration;
  } catch (error) {
    console.error("❌ Error getting video duration:", error);
    console.log("⚠️ Proceeding without duration information");
    return 0; // Fallback to avoid breaking compression
  }
};

// Function to compress video using react-native-compressor to target ~3MB
const compressVideo = async (inputPath: string): Promise<string> => {
  try {
    console.log(
      "🗜️ Starting video compression with react-native-compressor...",
    );
    console.log("Input path:", inputPath);

    // Normalize input path for react-native-compressor
    let normalizedInputPath = inputPath;
    if (!inputPath.startsWith("file://") && !inputPath.startsWith("http")) {
      normalizedInputPath = `file://${inputPath}`;
    }
    console.log("🔧 Normalized input path:", normalizedInputPath);

    // Get original file size
    const originalSizeMB = await getFileSizeInMB(inputPath);
    console.log(`📏 Original file size: ${originalSizeMB.toFixed(2)} MB`);

    // Get video duration for better compression settings
    const duration = await getVideoDuration(inputPath);

    // Calculate target size for ~3MB file size
    const targetSizeMB = 3;

    console.log(`🎯 Target file size: ${targetSizeMB} MB`);
    if (duration > 0) {
      console.log(`⏱️ Video duration: ${duration.toFixed(2)} seconds`);
    }

    // Try manual compression first
    let compressedPath: string;
    try {
      console.log("🔧 Attempting manual compression...");
      compressedPath = await Video.compress(
        normalizedInputPath,
        {
          compressionMethod: "manual", // Manual compression for better control
          bitrate: 500000, // 500 kbps for target ~3MB
          maxSize: 640, // Maximum dimension (width or height)
          minimumFileSizeForCompress: 0, // Compress all files
        },
        (progress) => {
          console.log(
            `📊 Manual compression progress: ${Math.round(progress * 100)}%`,
          );
        },
      );
      console.log("✅ Manual compression completed, path:", compressedPath);
    } catch (manualError) {
      console.warn(
        "⚠️ Manual compression failed, trying auto compression:",
        manualError,
      );

      // Fallback to auto compression
      console.log("🔄 Attempting auto compression...");
      compressedPath = await Video.compress(
        normalizedInputPath,
        {
          compressionMethod: "auto", // WhatsApp-like compression
          maxSize: 640, // Maximum dimension (width or height)
          minimumFileSizeForCompress: 0, // Compress all files
        },
        (progress) => {
          console.log(
            `📊 Auto compression progress: ${Math.round(progress * 100)}%`,
          );
        },
      );
      console.log("✅ Auto compression completed, path:", compressedPath);
    }

    console.log("🔍 Compressed path returned:", compressedPath);
    console.log("🔍 Compressed path type:", typeof compressedPath);
    console.log("🔍 Compressed path length:", compressedPath?.length);

    // Check if compressed file exists and is accessible
    if (!compressedPath || compressedPath.trim() === "") {
      throw new Error("Video compression failed: No output path returned");
    }

    // Wait a moment for the file to be fully written
    console.log("⏳ Waiting for file to be fully written...");
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Try multiple path formats for existence check
    let fileExists = false;
    let finalPath = compressedPath;

    // Check with original path
    fileExists = await ReactNativeBlobUtil.fs.exists(compressedPath);
    console.log(
      "📂 Output file exists check (original):",
      fileExists,
      "Path:",
      compressedPath,
    );

    if (!fileExists) {
      // Try without file:// prefix
      const cleanPath = compressedPath.replace("file://", "");
      fileExists = await ReactNativeBlobUtil.fs.exists(cleanPath);
      console.log(
        "📂 Output file exists check (clean):",
        fileExists,
        "Path:",
        cleanPath,
      );

      if (fileExists) {
        finalPath = cleanPath;
      } else {
        // Try with file:// prefix
        const prefixedPath = compressedPath.startsWith("file://")
          ? compressedPath
          : `file://${compressedPath}`;
        fileExists = await ReactNativeBlobUtil.fs.exists(prefixedPath);
        console.log(
          "📂 Output file exists check (prefixed):",
          fileExists,
          "Path:",
          prefixedPath,
        );

        if (fileExists) {
          finalPath = prefixedPath;
        }
      }
    }

    if (!fileExists) {
      throw new Error(
        `Video compression failed: Output file not created at ${compressedPath}`,
      );
    }

    // Get compressed file size
    const compressedSizeMB = await getFileSizeInMB(finalPath);
    console.log(`📏 Compressed file size: ${compressedSizeMB.toFixed(2)} MB`);
    console.log(
      `📉 Size reduction: ${(((originalSizeMB - compressedSizeMB) / originalSizeMB) * 100).toFixed(2)}%`,
    );

    // Check if compressed file meets target size
    if (compressedSizeMB > targetSizeMB) {
      console.warn(
        `⚠️ Compressed file size (${compressedSizeMB.toFixed(2)} MB) exceeds target of ${targetSizeMB} MB`,
      );
    }

    console.log("✅ Video compression successful, output at:", finalPath);
    return finalPath;
  } catch (error) {
    console.error("❌ Video compression error:", error);
    throw error;
  }
};

/**
 * Compress video for Sendbird upload
 * Compresses videos aggressively to ensure reliable upload (targets 5-10MB max)
 * Uses adaptive compression based on video size and duration
 * This compression is independent of the S3 compression (which targets ~3MB for audio extraction)
 * @param inputPath - The path to the video file
 * @returns The path to the compressed video file
 */
const compressVideoForSendbird = async (inputPath: string): Promise<string> => {
  try {
    console.log(
      "🗜️ Starting Sendbird video compression with react-native-compressor...",
    );
    console.log("Input path:", inputPath);

    // Normalize input path for react-native-compressor
    let normalizedInputPath = inputPath;
    if (!inputPath.startsWith("file://") && !inputPath.startsWith("http")) {
      normalizedInputPath = `file://${inputPath}`;
    }
    console.log("🔧 Normalized input path:", normalizedInputPath);

    // Get original file size
    const originalSizeMB = await getFileSizeInMB(inputPath);
    console.log(`📏 Original file size: ${originalSizeMB.toFixed(2)} MB`);

    // Get video duration for better compression settings
    const duration = await getVideoDuration(inputPath);
    if (duration > 0) {
      console.log(`⏱️ Video duration: ${duration.toFixed(2)} seconds`);
    }

    // More aggressive target size to ensure reliable upload
    // Target 5-10MB depending on video length (keeps quality reasonable while ensuring upload success)
    let targetSizeMB: number;
    if (duration > 0) {
      // For longer videos, allow slightly larger size but cap at 10MB
      targetSizeMB = Math.min(Math.max(5, duration * 0.3), 10);
    } else {
      // Default to 8MB if duration unknown
      targetSizeMB = 8;
    }
    console.log(`🎯 Target file size: ${targetSizeMB.toFixed(2)} MB`);

    // Calculate aggressive bitrate based on target size and duration
    let bitrate: number;
    let maxSize: number;

    if (duration > 0) {
      // Calculate bitrate to achieve target size: (targetSize in bits) / duration
      // Use 80% of calculated bitrate to ensure we stay under target
      const targetBitrate = (targetSizeMB * 8 * 1024 * 1024) / duration;
      bitrate = Math.max(300000, Math.min(targetBitrate * 0.8, 2000000)); // Between 300 kbps and 2 Mbps
      console.log(
        `📊 Calculated bitrate: ${(bitrate / 1000000).toFixed(2)} Mbps`,
      );
    } else {
      // Default conservative bitrate if duration unknown
      bitrate = 800000; // 800 kbps
      console.log(`📊 Using default bitrate: 0.8 Mbps`);
    }

    // Adaptive resolution based on target size
    // Smaller target = lower resolution for better compression
    if (targetSizeMB <= 6) {
      maxSize = 960; // 960p for very aggressive compression
    } else if (targetSizeMB <= 8) {
      maxSize = 1080; // 1080p for moderate compression
    } else {
      maxSize = 1280; // 1280p for lighter compression
    }
    console.log(`📐 Max resolution: ${maxSize}p`);

    let compressedPath: string;
    try {
      console.log("🔧 Attempting manual compression for Sendbird...");
      compressedPath = await Video.compress(
        normalizedInputPath,
        {
          compressionMethod: "manual",
          bitrate: bitrate,
          maxSize: maxSize,
          minimumFileSizeForCompress: 0,
        },
        (progress) => {
          console.log(
            `📊 Sendbird compression progress: ${Math.round(progress * 100)}%`,
          );
        },
      );
      console.log(
        "✅ Manual compression for Sendbird completed, path:",
        compressedPath,
      );
    } catch (manualError) {
      console.warn(
        "⚠️ Manual compression failed, trying auto compression:",
        manualError,
      );

      // Fallback to auto compression with conservative settings
      console.log("🔄 Attempting auto compression for Sendbird...");
      compressedPath = await Video.compress(
        normalizedInputPath,
        {
          compressionMethod: "auto",
          maxSize: 960, // Use lower resolution for auto to ensure smaller size
          minimumFileSizeForCompress: 0,
        },
        (progress) => {
          console.log(
            `📊 Auto compression progress: ${Math.round(progress * 100)}%`,
          );
        },
      );
      console.log("✅ Auto compression completed, path:", compressedPath);
    }

    console.log("🔍 Compressed path returned:", compressedPath);

    // Check if compressed file exists and is accessible
    if (!compressedPath || compressedPath.trim() === "") {
      throw new Error(
        "Sendbird video compression failed: No output path returned",
      );
    }

    // Wait a moment for the file to be fully written
    console.log("⏳ Waiting for file to be fully written...");
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Try multiple path formats for existence check
    let fileExists = false;
    let finalPath = compressedPath;

    // Check with original path
    fileExists = await ReactNativeBlobUtil.fs.exists(compressedPath);
    console.log(
      "📂 Output file exists check (original):",
      fileExists,
      "Path:",
      compressedPath,
    );

    if (!fileExists) {
      // Try without file:// prefix
      const cleanPath = compressedPath.replace("file://", "");
      fileExists = await ReactNativeBlobUtil.fs.exists(cleanPath);
      console.log(
        "📂 Output file exists check (clean):",
        fileExists,
        "Path:",
        cleanPath,
      );

      if (fileExists) {
        finalPath = cleanPath;
      } else {
        // Try with file:// prefix
        const prefixedPath = compressedPath.startsWith("file://")
          ? compressedPath
          : `file://${compressedPath}`;
        fileExists = await ReactNativeBlobUtil.fs.exists(prefixedPath);
        console.log(
          "📂 Output file exists check (prefixed):",
          fileExists,
          "Path:",
          prefixedPath,
        );

        if (fileExists) {
          finalPath = prefixedPath;
        }
      }
    }

    if (!fileExists) {
      throw new Error(
        `Sendbird video compression failed: Output file not created at ${compressedPath}`,
      );
    }

    // Get compressed file size
    const compressedSizeMB = await getFileSizeInMB(finalPath);
    console.log(
      `📏 Compressed file size for Sendbird: ${compressedSizeMB.toFixed(2)} MB`,
    );
    console.log(
      `📉 Size reduction: ${(((originalSizeMB - compressedSizeMB) / originalSizeMB) * 100).toFixed(2)}%`,
    );

    // If compressed file is still too large (>15MB), try even more aggressive compression
    if (compressedSizeMB > 15) {
      console.warn(
        `⚠️ Compressed file size (${compressedSizeMB.toFixed(2)} MB) is larger than 15MB, attempting ultra compression...`,
      );

      try {
        const ultraCompressedPath = await Video.compress(
          normalizedInputPath,
          {
            compressionMethod: "manual",
            bitrate: 400000, // Very low bitrate (400 kbps)
            maxSize: 720, // Lower resolution (720p)
            minimumFileSizeForCompress: 0,
          },
          (progress) => {
            console.log(
              `📊 Ultra compression progress: ${Math.round(progress * 100)}%`,
            );
          },
        );

        // Check ultra compressed file
        const ultraCleanPath = ultraCompressedPath.replace("file://", "");
        const ultraExists = await ReactNativeBlobUtil.fs.exists(ultraCleanPath);

        if (ultraExists) {
          const ultraSizeMB = await getFileSizeInMB(ultraCleanPath);
          console.log(
            `📏 Ultra compressed file size: ${ultraSizeMB.toFixed(2)} MB`,
          );

          // If ultra compression resulted in smaller file, use it
          if (ultraSizeMB < compressedSizeMB) {
            console.log("✅ Using ultra compressed version");
            // Clean up the previous compressed file
            try {
              await ReactNativeBlobUtil.fs.unlink(finalPath);
            } catch (e) {
              console.warn("Could not delete intermediate file:", e);
            }
            finalPath = ultraCleanPath;
          }
        }
      } catch (ultraError) {
        console.warn(
          "⚠️ Ultra compression failed, using previous result:",
          ultraError,
        );
      }
    }

    // Final size check
    const finalSizeMB = await getFileSizeInMB(finalPath);
    console.log(
      `📏 Final compressed file size for Sendbird: ${finalSizeMB.toFixed(2)} MB`,
    );

    // Check if compressed file meets Sendbird's 25MB limit
    if (finalSizeMB > 25) {
      console.error(
        `❌ Compressed file size (${finalSizeMB.toFixed(2)} MB) still exceeds Sendbird's 25MB limit`,
      );
      throw new Error(
        `Video file too large even after compression: ${finalSizeMB.toFixed(2)} MB (limit: 25 MB)`,
      );
    } else if (finalSizeMB > 15) {
      console.warn(
        `⚠️ Compressed file size (${finalSizeMB.toFixed(2)} MB) is large but within limit`,
      );
    } else {
      console.log(
        `✅ Compressed file size (${finalSizeMB.toFixed(2)} MB) is optimal for upload`,
      );
    }

    console.log(
      "✅ Video compression for Sendbird successful, output at:",
      finalPath,
    );
    return finalPath;
  } catch (error) {
    console.error("❌ Sendbird video compression error:", error);
    throw error;
  }
};

/**
 * Get presigned S3 upload URL from the backend
 */
const getPresignedUploadUrl = async (
  fileName: string,
  fileType: string,
  token: string,
  uploadType: "sitewalk" | "normal" = "sitewalk",
  projectId?: number,
): Promise<PresignedUploadResponse> => {
  try {
    // console.log("📝 Requesting presigned URL...");
    // console.log("File name:", fileName);
    // console.log("File type:", fileType);
    // console.log("Upload type:", uploadType);
    // console.log("Project ID:", projectId);

    const requestBody: {
      file_name: string;
      file_type: string;
      upload_type: string;
      project_id?: number;
    } = {
      file_name: fileName,
      file_type: fileType,
      upload_type: uploadType,
    };

    if (projectId) {
      requestBody.project_id = projectId;
    }

    const endPoint =
      uploadType === "normal"
        ? `${process.env.EXPO_PUBLIC_BASE_URL}/videos`
        : `${process.env.EXPO_PUBLIC_BASE_URL}/sitewalk`;

    const response = await fetch(endPoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Failed to get presigned URL: ${response.status} ${errorText}`,
      );
    }

    const data = await response.json();
    // console.log("✅ Presigned URL received");
    return data;
  } catch (error) {
    Logger.error("Failed to get presigned URL", error);
    throw error;
  }
};

const uploadVideoWithBlobUtil = async (
  file: any,
  token: string,
  uploadType: "sitewalk" | "normal" = "sitewalk",
  projectId?: number,
) => {
  try {
    console.log("📤 Starting blob util upload...");
    console.log("File:", file);
    console.log("Upload type:", uploadType);
    console.log("Project ID:", projectId);

    // For simulator files, try different approaches
    let originalPath = file.uri;
    let cleanPath = file.uri.replace("file://", "");

    console.log("🛤️ Original path:", originalPath);
    console.log("🛤️ Clean path:", cleanPath);

    // Check file existence with both FileSystem and BlobUtil
    const fileInfo = await FileSystem.getInfoAsync(cleanPath);
    const rnfsExists = fileInfo.exists;
    const blobExists = await ReactNativeBlobUtil.fs.exists(cleanPath);

    console.log("📂 FileSystem sees file:", rnfsExists);
    console.log("📂 BlobUtil sees file:", blobExists);

    if (!rnfsExists && !blobExists) {
      throw new Error(`File not accessible at: ${cleanPath}`);
    }

    // Check file size before compression
    const originalSizeMB = await getFileSizeInMB(cleanPath);
    const targetSizeMB = 3;
    const needsCompression = originalSizeMB > targetSizeMB;

    console.log(
      `📏 File size check: ${originalSizeMB.toFixed(2)} MB (Compression ${needsCompression ? "required" : "not needed"})`,
    );

    // Compress the video only if size > 3MB
    let compressedFilePath: string | null = null;

    if (needsCompression) {
      try {
        console.log("🗜️ Compressing video...");
        compressedFilePath = await compressVideo(cleanPath);
        cleanPath = compressedFilePath; // Use compressed path for upload
        console.log("✅ Compression complete, new path:", cleanPath);
      } catch (compressionError) {
        console.error(
          "⚠️ Compression failed, proceeding with original file:",
          compressionError,
        );
        // Proceed with original file if compression fails
      }
    } else {
      console.log("✅ Skipping compression, file size is within target");
    }

    // Step 1: Get presigned upload URL from backend
    let presignedData: PresignedUploadResponse;
    try {
      presignedData = await getPresignedUploadUrl(
        file.name || "video.mp4",
        file.type || "video/mp4",
        token,
        uploadType,
        projectId,
      );
    } catch (presignedError) {
      console.error("❌ Failed to get presigned URL:", presignedError);
      throw presignedError;
    }

    // Step 2: Upload to S3 using presigned URL
    try {
      console.log("🎯 Uploading to S3...");
      console.log("S3 URL:", presignedData.upload_url);

      // Prepare form data fields from presigned response
      // Each field must be a separate multipart form field for S3
      const formFields: {
        name: string;
        data: string;
      }[] = [];

      // Add all presigned upload fields first (order matters for S3)
      Object.entries(presignedData.upload_fields).forEach(([key, value]) => {
        formFields.push({
          name: key,
          data: String(value),
        });
      });

      // Add the file at the end (must be last according to S3 requirements)
      formFields.push({
        name: "file",
        filename: file.name || "video.mp4",
        type: file.type || "video/mp4",
        data: ReactNativeBlobUtil.wrap(cleanPath),
      } as any);

      const response = await ReactNativeBlobUtil.config({
        timeout: 120000,
        indicator: true, // Show network indicator
        IOSBackgroundTask: true, // Allow background upload on iOS
      })
        .fetch("POST", presignedData.upload_url, {}, formFields)
        .uploadProgress((written, total) => {
          console.log(
            "📊 Upload progress:",
            Math.round((written / total) * 100) + "%",
          );
        });

      console.log("📡 S3 Upload response status:", response.info().status);

      if (response.info().status >= 200 && response.info().status < 300) {
        console.log("✅ Upload to S3 successful!");
        return {
          video_uuid: presignedData.video_uuid,
          object_key: presignedData.object_key,
          url: presignedData.url,
          upload_url: presignedData.upload_url,
          success: true,
        };
      } else {
        throw new Error(
          `S3 upload failed: ${response.info().status} ${response.data}`,
        );
      }
    } catch (uploadError: unknown) {
      const errorMessage =
        uploadError instanceof Error
          ? uploadError.message
          : String(uploadError);
      console.error("❌ S3 upload failed:", errorMessage);
      throw new Error(`S3 upload failed: ${errorMessage}`);
    } finally {
      // Clean up compressed file if it exists
      if (compressedFilePath) {
        try {
          await ReactNativeBlobUtil.fs.unlink(compressedFilePath);
          console.log("🧹 Compressed file cleaned up");
        } catch (cleanupError) {
          console.warn("⚠️ Cleanup warning:", cleanupError);
        }
      }
    }
  } catch (error) {
    console.error("❌ Blob util upload error:", error);
    throw error;
  }
};

const getTaskSuggestionByUUID = async (uuid: string, token: string) => {
  const response = await fetch(
    `${process.env.EXPO_PUBLIC_BASE_URL}/sitewalk?file-uuid=${uuid}`,
    {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    },
  );
  const data = await response.json();

  return {
    data,
    status: response.status,
    statusText: response.statusText,
    ok: response.ok, // boolean: true if status 200-299
  };
};

const isVideoFile = (file: any): boolean => {
  if (!file) return false;

  // Check custom type first
  if (file.customType === "sitewalk") {
    return true;
  }

  // Check MIME type - includes all video/* types
  const mimeType =
    file.type?.toLowerCase() || file.mimeType?.toLowerCase() || "";
  if (mimeType.startsWith("video/")) {
    return true;
  }

  // Check mediaType from iOS image picker (expo-image-picker uses this)
  // mediaType: "video" is set by expo-image-picker for videos
  if (file.mediaType === "video") {
    console.log("📹 [isVideoFile] Detected iOS video via mediaType");
    return true;
  }

  // Additional MIME type checks for iOS-specific formats
  // These might come through as application/* in some cases
  const videoMimeTypes = [
    "application/x-mpegurl", // HLS playlist
    "application/vnd.apple.mpegurl", // HLS playlist (Apple)
    "image/mov", // Some systems report .mov as image
    "public.movie", // iOS UTI for movies
    "com.apple.quicktime-movie", // iOS UTI for QuickTime
  ];
  if (videoMimeTypes.includes(mimeType)) {
    return true;
  }

  // Check file extension
  const fileName = file.name?.toLowerCase() || "";
  const fileUri = file.uri?.toLowerCase() || "";
  const videoExtensions = [
    // Common formats
    ".mp4",
    ".avi",
    ".mov", // iPhone ProRes, Spatial Video, HEVC all use .mov container
    ".wmv",
    ".flv",
    ".webm",
    ".mkv",
    ".m4v",
    ".3gp",
    ".3g2",
    ".mpg",
    ".mpeg",
    ".m2v",
    ".ogv",
    ".asf",
    ".vob",
    // Additional iOS/Apple formats
    ".ts", // MPEG transport stream (HLS segments)
    ".mts", // AVCHD
    ".m2ts", // Blu-ray MPEG transport stream
    ".qt", // QuickTime legacy format
    // Streaming formats
    ".m3u8", // HLS playlist
    ".mpd", // DASH playlist
  ];

  // Check filename for extension
  if (videoExtensions.some((ext) => fileName.endsWith(ext))) {
    return true;
  }

  // Check URI for extension (iOS sometimes has extension in URI but not in name)
  if (videoExtensions.some((ext) => fileUri.endsWith(ext))) {
    return true;
  }

  // Check URI for video-related paths (iOS photo library patterns)
  const videoUriPatterns = [
    "/video/", // Common in iOS temp paths
    "/movies/", // Common in iOS
    "mediatype=video", // Query param
    "type=video", // Query param
    "/com.apple.avfoundation/", // AVFoundation paths
  ];
  if (videoUriPatterns.some((pattern) => fileUri.includes(pattern))) {
    console.log("📹 [isVideoFile] Detected iOS video via URI pattern");
    return true;
  }

  // Log only if file looks like it might be a video but wasn't detected
  // (name is numeric only - typical iOS photo library pattern for videos)
  const nameWithoutExt = fileName.replace(/\.[^.]+$/, "");
  if (/^\d+$/.test(nameWithoutExt) || /^\d+$/.test(fileName)) {
    console.log("📹 [isVideoFile] Potential undetected video (numeric name):", {
      name: file.name,
      type: file.type,
      mimeType: file.mimeType,
      mediaType: file.mediaType,
      uri: file.uri?.substring(0, 100),
    });
  }

  return false;
};

export {
  compressVideoForSendbird,
  getFileSizeInMB,
  getTaskSuggestionByUUID,
  getVideoDuration,
  isVideoFile,
  uploadVideoWithBlobUtil,
};
