export interface ParsedExportNotificationPayload {
  downloadLink: string;
  exportId: string;
  presignedUrl: string;
}

export const EXPORT_NOTIFICATION_DEDUPE_WINDOW_MS = 15_000;

const asRecord = (value: unknown): Record<string, unknown> | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
};

const parseJsonRecord = (value: unknown): Record<string, unknown> | null => {
  if (typeof value !== "string") {
    return null;
  }

  try {
    return asRecord(JSON.parse(value));
  } catch {
    return null;
  }
};

const asString = (value: unknown): string => {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  return "";
};

const getFirstString = (
  source: Record<string, unknown>,
  keys: string[],
): string => {
  for (const key of keys) {
    const value = asString(source[key]);
    if (value) {
      return value;
    }
  }

  return "";
};

export const parseExportNotificationPayload = (
  value: unknown,
): ParsedExportNotificationPayload | null => {
  const payload = asRecord(value);
  if (!payload) {
    return null;
  }

  const candidates: Record<string, unknown>[] = [
    payload,
    asRecord(payload.data),
    asRecord(payload.payload),
    parseJsonRecord(payload.data),
    parseJsonRecord(payload.payload),
  ].filter((candidate): candidate is Record<string, unknown> =>
    Boolean(candidate),
  );

  const source =
    candidates.find(
      (candidate) =>
        candidate.export_id ||
        candidate.presigned_url ||
        candidate.download_url,
    ) ?? payload;

  const exportId = getFirstString(source, ["export_id"]);
  const presignedUrl = getFirstString(source, ["presigned_url"]);
  const downloadLink = getFirstString(source, ["download_url"]) || presignedUrl;

  if (!exportId && !presignedUrl && !downloadLink) {
    return null;
  }

  if (!presignedUrl) {
    return null;
  }

  return {
    exportId,
    presignedUrl,
    downloadLink,
  };
};

export const buildExportNotificationEventKey = (
  payload: ParsedExportNotificationPayload,
): string => {
  if (payload.exportId) {
    return `export:${payload.exportId}`;
  }

  if (payload.presignedUrl) {
    return `url:${payload.presignedUrl}`;
  }

  return `download:${payload.downloadLink}`;
};
