import axios from "../axios";
import { deleteAsset, getAssets, type GetAssetsParams } from "../assets";

jest.mock("../axios", () => ({
  get: jest.fn(),
  delete: jest.fn(),
}));

jest.mock("../Logger", () => ({
  withSentryLog: (fn: Function) => fn,
}));

const mockAxios = axios as jest.Mocked<typeof axios>;

describe("assets API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("deleteAsset", () => {
    it("should call DELETE /assets/photo/{id} for image type", async () => {
      mockAxios.delete.mockResolvedValue({ data: {} });

      await deleteAsset("123", "image");

      expect(mockAxios.delete).toHaveBeenCalledWith("/assets/photo/123");
    });

    it("should call DELETE /assets/media/{id} for media type", async () => {
      mockAxios.delete.mockResolvedValue({ data: {} });

      await deleteAsset("456", "media");

      expect(mockAxios.delete).toHaveBeenCalledWith("/assets/media/456");
    });

    it("should propagate API errors", async () => {
      const error = new Error("Network error");
      mockAxios.delete.mockRejectedValue(error);

      await expect(deleteAsset("123", "image")).rejects.toThrow(
        "Network error",
      );
    });
  });

  describe("getAssets", () => {
    const params: GetAssetsParams = {
      projectId: "proj-1",
      fromDate: "2025-01-01",
      toDate: "2025-12-31",
      sort: "desc",
      size: 20,
      page: 1,
      createdBy: "user-1",
    };

    it("should call GET /assets with correct params", async () => {
      mockAxios.get.mockResolvedValue({
        data: {
          media_contents: [
            {
              id: 1,
              thumbnail_url: "https://example.com/thumb.jpg",
              url: "https://example.com/photo.jpg",
              bucket_id: "bucket",
              created_at: "2025-01-01",
              filename: "photo.jpg",
              object_key: "key",
              source_type: "photo",
              updated_at: "2025-01-01",
            },
          ],
        },
      });

      const result = await getAssets(params);

      expect(mockAxios.get).toHaveBeenCalledWith("/assets", { params });
      expect(result.media_contents).toHaveLength(1);
    });

    it("should use url as fallback when thumbnail_url is null", async () => {
      mockAxios.get.mockResolvedValue({
        data: {
          media_contents: [
            {
              id: 1,
              thumbnail_url: null,
              url: "https://example.com/photo.jpg",
              bucket_id: "bucket",
              created_at: "2025-01-01",
              filename: "photo.jpg",
              object_key: "key",
              source_type: "photo",
              updated_at: "2025-01-01",
            },
          ],
        },
      });

      const result = await getAssets(params);

      expect(result.media_contents[0].thumbnail_url).toBe(
        "https://example.com/photo.jpg",
      );
    });
  });
});
