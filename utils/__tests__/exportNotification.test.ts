import {
  buildExportNotificationEventKey,
  parseExportNotificationPayload,
} from "../exportNotification";

describe("exportNotification utils", () => {
  describe("parseExportNotificationPayload", () => {
    it("returns null for non-object payloads", () => {
      expect(parseExportNotificationPayload(null)).toBeNull();
      expect(parseExportNotificationPayload("not-an-object")).toBeNull();
      expect(parseExportNotificationPayload(123)).toBeNull();
    });

    it("parses payload from root object and normalizes values", () => {
      const parsed = parseExportNotificationPayload({
        export_id: 42,
        presigned_url: "https://example.com/presigned.zip",
        download_url: "https://example.com/download.zip",
      });

      expect(parsed).toEqual({
        exportId: "42",
        presignedUrl: "https://example.com/presigned.zip",
        downloadLink: "https://example.com/download.zip",
      });
    });

    it("parses payload from nested data object", () => {
      const parsed = parseExportNotificationPayload({
        data: {
          export_id: "exp-1",
          presigned_url: "https://example.com/presigned-1.zip",
          download_url: "https://example.com/download-1.zip",
        },
      });

      expect(parsed).toEqual({
        exportId: "exp-1",
        presignedUrl: "https://example.com/presigned-1.zip",
        downloadLink: "https://example.com/download-1.zip",
      });
    });

    it("parses payload from JSON string data and falls back downloadLink to presignedUrl", () => {
      const parsed = parseExportNotificationPayload({
        data: JSON.stringify({
          export_id: "exp-json",
          presigned_url: "https://example.com/presigned-json.zip",
        }),
      });

      expect(parsed).toEqual({
        exportId: "exp-json",
        presignedUrl: "https://example.com/presigned-json.zip",
        downloadLink: "https://example.com/presigned-json.zip",
      });
    });

    it("returns null when presigned_url is missing", () => {
      const parsed = parseExportNotificationPayload({
        export_id: "exp-no-presigned",
        download_url: "https://example.com/download-only.zip",
      });

      expect(parsed).toBeNull();
    });
  });

  describe("buildExportNotificationEventKey", () => {
    it("prefers exportId when available", () => {
      expect(
        buildExportNotificationEventKey({
          exportId: "exp-100",
          presignedUrl: "https://example.com/a.zip",
          downloadLink: "https://example.com/b.zip",
        }),
      ).toBe("export:exp-100");
    });

    it("falls back to presignedUrl when exportId is empty", () => {
      expect(
        buildExportNotificationEventKey({
          exportId: "",
          presignedUrl: "https://example.com/a.zip",
          downloadLink: "https://example.com/b.zip",
        }),
      ).toBe("url:https://example.com/a.zip");
    });

    it("falls back to downloadLink when exportId and presignedUrl are empty", () => {
      expect(
        buildExportNotificationEventKey({
          exportId: "",
          presignedUrl: "",
          downloadLink: "https://example.com/b.zip",
        }),
      ).toBe("download:https://example.com/b.zip");
    });
  });
});
