import { toStagingKey, getViewUrlCached } from "../viewUrlCache";

// --- Mocks ---

const mockGetViewUrl = jest.fn();
jest.mock("@/api/s3", () => ({
  getViewUrl: (...args: unknown[]) => mockGetViewUrl(...args),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

// Helper: generate a unique key per test to avoid in-memory cache collisions
let keyCounter = 0;
const uniqueKey = (base = "20170/photos/img") => `${base}-${++keyCounter}.jpg`;

// ---------------------------------------------------------------------------
// toStagingKey
// ---------------------------------------------------------------------------
describe("toStagingKey", () => {
  it("converts landing format photos key to staging format", () => {
    expect(toStagingKey("photos/20170/image.jpg")).toBe(
      "20170/photos/image.jpg",
    );
  });

  it("converts landing format videos key to staging format", () => {
    expect(toStagingKey("videos/20170/clip.mp4")).toBe("20170/videos/clip.mp4");
  });

  it("converts landing format media key to staging format", () => {
    expect(toStagingKey("media/20170/file.webp")).toBe("20170/media/file.webp");
  });

  it("handles nested paths after project id", () => {
    expect(toStagingKey("photos/20170/sub/dir/image.jpg")).toBe(
      "20170/photos/sub/dir/image.jpg",
    );
  });

  it("returns staging format key as-is", () => {
    expect(toStagingKey("20170/photos/image.jpg")).toBe(
      "20170/photos/image.jpg",
    );
  });

  it("returns key as-is when prefix is not a known landing prefix", () => {
    expect(toStagingKey("documents/20170/file.pdf")).toBe(
      "documents/20170/file.pdf",
    );
  });

  it("returns key as-is when there are fewer than 3 parts", () => {
    expect(toStagingKey("photos/only")).toBe("photos/only");
  });

  it("returns single segment key as-is", () => {
    expect(toStagingKey("just-a-key")).toBe("just-a-key");
  });

  it("returns empty string as-is", () => {
    expect(toStagingKey("")).toBe("");
  });
});

// ---------------------------------------------------------------------------
// getViewUrlCached
// ---------------------------------------------------------------------------
describe("getViewUrlCached", () => {
  it("calls getViewUrl with normalized key and sourceType", async () => {
    mockGetViewUrl.mockResolvedValue({ url: "https://cdn/img.jpg" });
    const key = uniqueKey("photos/20170/normalize");

    await getViewUrlCached(key, "photo");

    // landing key gets converted to staging
    expect(mockGetViewUrl).toHaveBeenCalledWith(toStagingKey(key), "photo");
  });

  it("passes staging-format key through without conversion", async () => {
    mockGetViewUrl.mockResolvedValue({ url: "https://cdn/img.jpg" });
    const key = uniqueKey("20170/photos/passthrough");

    await getViewUrlCached(key, "photo");

    expect(mockGetViewUrl).toHaveBeenCalledWith(key, "photo");
  });

  it("returns url and thumbnail_url from API response", async () => {
    mockGetViewUrl.mockResolvedValue({
      url: "https://cdn/img.jpg",
      thumbnail_url: "https://cdn/thumb.webp",
    });

    const result = await getViewUrlCached(uniqueKey(), "photo");

    expect(result).toEqual({
      url: "https://cdn/img.jpg",
      thumbnail_url: "https://cdn/thumb.webp",
    });
  });

  it("deduplicates concurrent calls for the same key", async () => {
    mockGetViewUrl.mockResolvedValue({ url: "https://cdn/img.jpg" });
    const key = uniqueKey();

    const [r1, r2] = await Promise.all([
      getViewUrlCached(key, "photo"),
      getViewUrlCached(key, "photo"),
    ]);

    expect(mockGetViewUrl).toHaveBeenCalledTimes(1);
    expect(r1).toBe(r2);
  });

  it("deduplicates landing and staging variants of the same key", async () => {
    mockGetViewUrl.mockResolvedValue({ url: "https://cdn/img.jpg" });
    const n = ++keyCounter;
    const landingKey = `photos/20170/dedup-${n}.jpg`;
    const stagingKey = `20170/photos/dedup-${n}.jpg`;

    await Promise.all([
      getViewUrlCached(landingKey, "photo"),
      getViewUrlCached(stagingKey, "photo"),
    ]);

    expect(mockGetViewUrl).toHaveBeenCalledTimes(1);
  });

  it("does NOT deduplicate calls with different sourceTypes", async () => {
    mockGetViewUrl.mockResolvedValue({ url: "https://cdn/img.jpg" });
    const key = uniqueKey();

    await Promise.all([
      getViewUrlCached(key, "photo"),
      getViewUrlCached(key, "media"),
    ]);

    expect(mockGetViewUrl).toHaveBeenCalledTimes(2);
  });

  it("returns cached result on subsequent calls within TTL", async () => {
    mockGetViewUrl.mockResolvedValue({ url: "https://cdn/img.jpg" });
    const key = uniqueKey();

    await getViewUrlCached(key, "photo");
    await getViewUrlCached(key, "photo");

    expect(mockGetViewUrl).toHaveBeenCalledTimes(1);
  });

  it("removes cache entry on failure so next call retries", async () => {
    const key = uniqueKey("20170/photos/fail");
    mockGetViewUrl.mockRejectedValueOnce(new Error("Network error"));
    mockGetViewUrl.mockResolvedValueOnce({ url: "https://cdn/img.jpg" });

    await expect(getViewUrlCached(key, "photo")).rejects.toThrow(
      "Network error",
    );

    const result = await getViewUrlCached(key, "photo");

    expect(mockGetViewUrl).toHaveBeenCalledTimes(2);
    expect(result.url).toBe("https://cdn/img.jpg");
  });

  it("propagates errors from getViewUrl", async () => {
    const key = uniqueKey("20170/photos/error");
    mockGetViewUrl.mockRejectedValue(new Error("Server error"));

    await expect(getViewUrlCached(key, "photo")).rejects.toThrow(
      "Server error",
    );
  });
});
