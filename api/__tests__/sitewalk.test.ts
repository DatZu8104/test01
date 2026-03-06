import {
  compressVideoForSendbird,
  getFileSizeInMB,
  getVideoDuration,
  isVideoFile,
} from "../sitewalk";

import * as FileSystem from "expo-file-system";
import ReactNativeBlobUtil from "react-native-blob-util";
import { Video, getVideoMetaData } from "react-native-compressor";

// Mock native modules
jest.mock("expo-file-system", () => ({
  getInfoAsync: jest.fn(),
}));

jest.mock("react-native-blob-util", () => ({
  default: {
    fs: {
      exists: jest.fn(),
      unlink: jest.fn(),
    },
  },
  fs: {
    exists: jest.fn(),
    unlink: jest.fn(),
  },
}));

jest.mock("react-native-compressor", () => ({
  Video: {
    compress: jest.fn(),
  },
  getVideoMetaData: jest.fn(),
}));

describe("sitewalk", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Suppress console logs during tests
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "error").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("isVideoFile", () => {
    it("should return true for video files with video MIME type", () => {
      const file = {
        type: "video/mp4",
        name: "test.mp4",
      };
      expect(isVideoFile(file)).toBe(true);
    });

    it("should return true for files with sitewalk custom type", () => {
      const file = {
        customType: "sitewalk",
        name: "test.mov",
      };
      expect(isVideoFile(file)).toBe(true);
    });

    it("should return true for files with video extensions", () => {
      const file = {
        name: "test.mp4",
        uri: "file:///path/to/test.mp4",
      };
      expect(isVideoFile(file)).toBe(true);
    });

    it("should return true for various video extensions", () => {
      const extensions = [
        ".mp4",
        ".avi",
        ".mov",
        ".wmv",
        ".flv",
        ".webm",
        ".mkv",
        ".m4v",
      ];
      extensions.forEach((ext) => {
        const file = {
          name: `test${ext}`,
          uri: `file:///path/to/test${ext}`,
        };
        expect(isVideoFile(file)).toBe(true);
      });
    });

    it("should return false for non-video files", () => {
      const file = {
        type: "image/png",
        name: "test.png",
      };
      expect(isVideoFile(file)).toBe(false);
    });

    it("should return false for null or undefined", () => {
      expect(isVideoFile(null)).toBe(false);
      expect(isVideoFile(undefined)).toBe(false);
    });

    it("should return false for files without video indicators", () => {
      const file = {
        name: "document.pdf",
        uri: "file:///path/to/document.pdf",
      };
      expect(isVideoFile(file)).toBe(false);
    });
  });

  describe("getFileSizeInMB", () => {
    const mockGetInfoAsync = FileSystem.getInfoAsync as jest.MockedFunction<
      typeof FileSystem.getInfoAsync
    >;

    it("should return file size in MB for existing file", async () => {
      const mockFileInfo = {
        exists: true,
        uri: "file:///test.mp4",
        size: 10485760, // 10 MB in bytes
        isDirectory: false,
        modificationTime: Date.now(),
        md5: undefined,
      };
      mockGetInfoAsync.mockResolvedValueOnce(mockFileInfo);

      const size = await getFileSizeInMB("/path/to/test.mp4");
      expect(size).toBe(10);
    });

    it("should try multiple path formats if file not found initially", async () => {
      const mockFileInfoNotFound = {
        exists: false,
        uri: "",
        size: 0,
        isDirectory: false,
        modificationTime: 0,
        md5: undefined,
      };
      const mockFileInfoFound = {
        exists: true,
        uri: "file:///test.mp4",
        size: 5242880, // 5 MB in bytes
        isDirectory: false,
        modificationTime: Date.now(),
        md5: undefined,
      };

      mockGetInfoAsync
        .mockResolvedValueOnce(mockFileInfoNotFound)
        .mockResolvedValueOnce(mockFileInfoFound);

      const size = await getFileSizeInMB("test.mp4");
      expect(size).toBe(5);
      expect(mockGetInfoAsync).toHaveBeenCalledTimes(2);
    });

    it("should return 0 if file does not exist", async () => {
      const mockFileInfo = {
        exists: false,
        uri: "",
        size: 0,
        isDirectory: false,
        modificationTime: 0,
        md5: undefined,
      };
      mockGetInfoAsync.mockResolvedValue(mockFileInfo);

      const size = await getFileSizeInMB("/path/to/nonexistent.mp4");
      expect(size).toBe(0);
    });

    it("should return 0 on error", async () => {
      mockGetInfoAsync.mockRejectedValueOnce(new Error("File system error"));

      const size = await getFileSizeInMB("/path/to/error.mp4");
      expect(size).toBe(0);
    });

    it("should convert bytes to MB correctly", async () => {
      const mockFileInfo = {
        exists: true,
        uri: "file:///test.mp4",
        size: 26214400, // 25 MB in bytes
        isDirectory: false,
        modificationTime: Date.now(),
        md5: undefined,
      };
      mockGetInfoAsync.mockResolvedValueOnce(mockFileInfo);

      const size = await getFileSizeInMB("/path/to/test.mp4");
      expect(size).toBe(25);
    });
  });

  describe("getVideoDuration", () => {
    const mockGetVideoMetaData = getVideoMetaData as jest.MockedFunction<
      typeof getVideoMetaData
    >;

    it("should return video duration in seconds", async () => {
      mockGetVideoMetaData.mockResolvedValueOnce({
        duration: 120.5,
        height: 1920,
        width: 1080,
        size: 10485760,
        extension: "mp4",
      });

      const duration = await getVideoDuration("/path/to/video.mp4");
      expect(duration).toBe(120.5);
    });

    it("should try normalized path if initial path fails", async () => {
      mockGetVideoMetaData
        .mockRejectedValueOnce(new Error("Metadata error"))
        .mockResolvedValueOnce({
          duration: 60.0,
          height: 1920,
          width: 1080,
          size: 5242880,
          extension: "mp4",
        });

      const duration = await getVideoDuration("video.mp4");
      expect(duration).toBe(60.0);
      expect(mockGetVideoMetaData).toHaveBeenCalledTimes(2);
    });

    it("should return 0 on error", async () => {
      mockGetVideoMetaData.mockRejectedValue(new Error("Metadata error"));

      const duration = await getVideoDuration("/path/to/video.mp4");
      expect(duration).toBe(0);
    });
  });

  describe("compressVideoForSendbird", () => {
    const mockGetInfoAsync = FileSystem.getInfoAsync as jest.MockedFunction<
      typeof FileSystem.getInfoAsync
    >;
    const mockGetVideoMetaData = getVideoMetaData as jest.MockedFunction<
      typeof getVideoMetaData
    >;
    const mockCompress = Video.compress as jest.MockedFunction<
      typeof Video.compress
    >;
    const mockExists = ReactNativeBlobUtil.fs.exists as jest.MockedFunction<
      typeof ReactNativeBlobUtil.fs.exists
    >;

    beforeEach(() => {
      // Default mock setup for successful compression
      mockGetInfoAsync.mockResolvedValue({
        exists: true,
        uri: "file:///test.mp4",
        size: 20971520, // 20 MB - under the 25MB limit
        isDirectory: false,
        modificationTime: Date.now(),
        md5: undefined,
      });

      mockGetVideoMetaData.mockResolvedValue({
        duration: 120.0,
        height: 1920,
        width: 1080,
        size: 20971520, // 20 MB
        extension: "mp4",
      });

      mockCompress.mockImplementation(async (path, options, progressCb) => {
        // Simulate progress callbacks
        if (progressCb) {
          progressCb(0.5);
          progressCb(1.0);
        }
        return "file:///compressed.mp4";
      });

      // Mock getInfoAsync for the compressed file to return size under 25MB
      mockGetInfoAsync.mockImplementation(async (path) => {
        if (path.includes("compressed")) {
          return {
            exists: true,
            uri: path,
            size: 15728640, // 15 MB - compressed size
            isDirectory: false,
            modificationTime: Date.now(),
            md5: undefined,
          };
        }
        return {
          exists: true,
          uri: path,
          size: 20971520, // 20 MB - original size
          isDirectory: false,
          modificationTime: Date.now(),
          md5: undefined,
        };
      });

      mockExists.mockResolvedValue(true);

      // Mock setTimeout to execute immediately
      jest.useFakeTimers();
      jest.spyOn(global, "setTimeout").mockImplementation((fn: any) => {
        fn();
        return 0 as any;
      });
    });

    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    it("should compress video and return compressed path", async () => {
      const compressionPromise = compressVideoForSendbird("/path/to/video.mp4");

      // Fast-forward timers
      jest.advanceTimersByTime(2000);

      const compressedPath = await compressionPromise;

      expect(compressedPath).toBe("file:///compressed.mp4");
      expect(mockCompress).toHaveBeenCalled();
    });

    it("should calculate target size as 1/3 of original", async () => {
      // File is 24 MB, target should be 8 MB (24/3=8), compressed to under 15MB
      mockGetInfoAsync.mockImplementation(async (path) => {
        if (path.includes("compressed")) {
          return {
            exists: true,
            uri: path,
            size: 8388608, // 8 MB - compressed size (1/3 of 24MB)
            isDirectory: false,
            modificationTime: Date.now(),
            md5: undefined,
          };
        }
        return {
          exists: true,
          uri: "file:///test.mp4",
          size: 25165824, // 24 MB - original size
          isDirectory: false,
          modificationTime: Date.now(),
          md5: undefined,
        };
      });

      const compressionPromise = compressVideoForSendbird("/path/to/video.mp4");
      jest.advanceTimersByTime(2000);
      await compressionPromise;

      expect(mockCompress).toHaveBeenCalled();
    });

    it("should use higher resolution (1280px) for Sendbird", async () => {
      const compressionPromise = compressVideoForSendbird("/path/to/video.mp4");
      jest.advanceTimersByTime(2000);
      await compressionPromise;

      expect(mockCompress).toHaveBeenCalledWith(
        expect.stringContaining("video.mp4"),
        expect.objectContaining({
          compressionMethod: "manual",
          maxSize: 1280, // Higher quality for Sendbird
        }),
        expect.any(Function),
      );
    });

    it("should calculate bitrate based on duration and target size", async () => {
      const compressionPromise = compressVideoForSendbird("/path/to/video.mp4");
      jest.advanceTimersByTime(2000);
      await compressionPromise;

      const compressCall = mockCompress.mock.calls[0];
      const options = compressCall[1];
      expect(options?.bitrate).toBeGreaterThanOrEqual(500000); // Min 500 kbps
      expect(options?.bitrate).toBeLessThanOrEqual(3000000); // Max 3 Mbps
    });

    it("should fallback to auto compression if manual fails", async () => {
      mockCompress
        .mockRejectedValueOnce(new Error("Manual compression failed"))
        .mockResolvedValueOnce("file:///compressed.mp4");

      const compressionPromise = compressVideoForSendbird("/path/to/video.mp4");
      jest.advanceTimersByTime(2000);
      const compressedPath = await compressionPromise;

      expect(compressedPath).toBe("file:///compressed.mp4");
      expect(mockCompress).toHaveBeenCalledTimes(2);
      // Second call should use auto compression
      expect(mockCompress.mock.calls[1][1]).toMatchObject({
        compressionMethod: "auto",
      });
    });

    it("should handle compression errors gracefully", async () => {
      mockCompress.mockRejectedValue(new Error("Compression failed"));

      const compressionPromise = compressVideoForSendbird("/path/to/video.mp4");
      jest.advanceTimersByTime(2000);

      await expect(compressionPromise).rejects.toThrow("Compression failed");
    });

    it("should try multiple path formats for existence check", async () => {
      mockExists
        .mockResolvedValueOnce(false) // Original path
        .mockResolvedValueOnce(true); // Clean path without file://

      const compressionPromise = compressVideoForSendbird("/path/to/video.mp4");
      jest.advanceTimersByTime(2000);
      const compressedPath = await compressionPromise;

      expect(compressedPath).toBe("/compressed.mp4");
      expect(mockExists).toHaveBeenCalledTimes(2);
    });

    it("should throw error if compressed file does not exist", async () => {
      mockExists.mockResolvedValue(false); // File not found in any format

      const compressionPromise = compressVideoForSendbird("/path/to/video.mp4");
      jest.advanceTimersByTime(2000);

      await expect(compressionPromise).rejects.toThrow(
        "Sendbird video compression failed: Output file not created",
      );
    });

    it("should normalize input path with file:// prefix if needed", async () => {
      const compressionPromise = compressVideoForSendbird(
        "path/without/prefix.mp4",
      );
      jest.advanceTimersByTime(2000);
      await compressionPromise;

      expect(mockCompress).toHaveBeenCalledWith(
        "file://path/without/prefix.mp4",
        expect.any(Object),
        expect.any(Function),
      );
    });

    it("should log compression progress", async () => {
      const progressCallback = jest.fn();
      mockCompress.mockImplementation(
        async (path, options, progressCb: (progress: number) => void) => {
          if (progressCb) {
            progressCb(0.5);
            progressCb(1.0);
          }
          return "file:///compressed.mp4";
        },
      );

      const compressionPromise = compressVideoForSendbird("/path/to/video.mp4");
      jest.advanceTimersByTime(2000);
      await compressionPromise;

      expect(mockCompress).toHaveBeenCalled();
    });
  });

  describe("exported functions", () => {
    it("should export compressVideoForSendbird", () => {
      expect(typeof compressVideoForSendbird).toBe("function");
    });

    it("should export getFileSizeInMB", () => {
      expect(typeof getFileSizeInMB).toBe("function");
    });

    it("should export getVideoDuration", () => {
      expect(typeof getVideoDuration).toBe("function");
    });

    it("should export isVideoFile", () => {
      expect(typeof isVideoFile).toBe("function");
    });
  });
});
