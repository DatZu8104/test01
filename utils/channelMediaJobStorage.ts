import type { Pin } from "@/api/keyplans";
import { mmkv } from "@/factory/mmkv";

export type ChannelMediaJobKind =
  | "video_uuid"
  | "sitewalk_uuid"
  | "image_s3"
  | "audio_transcript"
  | "pin_upload";

export interface LocalFileLike {
  uri: string;
  name?: string;
  type?: string;
  size?: number;
}

type ChannelMediaJobStatus = "pending" | "processing" | "failed";

export type PersistedChannelMediaJob =
  | {
      id: string;
      channelUrl: string;
      kind: "video_uuid";
      createdAt: number;
      attempts: number;
      status: ChannelMediaJobStatus;
      lastError?: string;
      payload: {
        file: LocalFileLike;
        projectId?: number;
        galleryId?: string;
      };
    }
  | {
      id: string;
      channelUrl: string;
      kind: "sitewalk_uuid";
      createdAt: number;
      attempts: number;
      status: ChannelMediaJobStatus;
      lastError?: string;
      payload: {
        file: LocalFileLike;
        projectId?: number;
      };
    }
  | {
      id: string;
      channelUrl: string;
      kind: "image_s3";
      createdAt: number;
      attempts: number;
      status: ChannelMediaJobStatus;
      lastError?: string;
      payload: {
        imageUri: string;
        messageText?: string;
        galleryId?: string;
      };
    }
  | {
      id: string;
      channelUrl: string;
      kind: "audio_transcript";
      createdAt: number;
      attempts: number;
      status: ChannelMediaJobStatus;
      lastError?: string;
      payload: {
        file: LocalFileLike;
      };
    }
  | {
      id: string;
      channelUrl: string;
      kind: "pin_upload";
      createdAt: number;
      attempts: number;
      status: ChannelMediaJobStatus;
      lastError?: string;
      payload: {
        imageUri: string;
        pin: Pin;
        messageText?: string;
      };
    };

const KEY_PREFIX = "channelMediaJob.v1:";
const MAX_ATTEMPTS = 3;
const TTL_MS = 7 * 24 * 60 * 60 * 1000;

const keyForId = (id: string): string => `${KEY_PREFIX}${id}`;

const safeJsonParse = <T>(raw: string | undefined, fallback: T): T => {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

export const saveChannelMediaJob = (job: PersistedChannelMediaJob): void => {
  mmkv.set(keyForId(job.id), JSON.stringify(job));
};

export const getChannelMediaJob = (
  id: string,
): PersistedChannelMediaJob | null => {
  const raw = mmkv.getString(keyForId(id));
  if (!raw) return null;
  const parsed = safeJsonParse<PersistedChannelMediaJob | null>(raw, null);
  return parsed;
};

export const deleteChannelMediaJob = (id: string): void => {
  mmkv.delete(keyForId(id));
};

export const isChannelMediaJobExpired = (
  job: PersistedChannelMediaJob,
  nowMs: number,
): boolean => nowMs - job.createdAt > TTL_MS;

export const canAttemptChannelMediaJob = (
  job: PersistedChannelMediaJob,
  nowMs: number,
): boolean =>
  !isChannelMediaJobExpired(job, nowMs) && job.attempts < MAX_ATTEMPTS;

export const markChannelMediaJobProcessing = (
  id: string,
  nowMs: number,
): PersistedChannelMediaJob | null => {
  const job = getChannelMediaJob(id);
  if (!job) return null;
  if (!canAttemptChannelMediaJob(job, nowMs)) return null;

  const next: PersistedChannelMediaJob = {
    ...job,
    status: "processing",
    attempts: job.attempts + 1,
  };
  saveChannelMediaJob(next);
  return next;
};

export const markChannelMediaJobFailed = (
  id: string,
  errorMessage: string,
): void => {
  const job = getChannelMediaJob(id);
  if (!job) return;
  const next: PersistedChannelMediaJob = {
    ...job,
    status: "failed",
    lastError: errorMessage,
  };
  saveChannelMediaJob(next);
};

export const purgeOldChannelMediaJobs = (nowMs: number): void => {
  const keys = mmkv.getAllKeys();
  for (const key of keys) {
    if (!key.startsWith(KEY_PREFIX)) continue;
    const raw = mmkv.getString(key);
    const job = safeJsonParse<PersistedChannelMediaJob | null>(raw, null);
    if (
      !job ||
      isChannelMediaJobExpired(job, nowMs) ||
      job.attempts >= MAX_ATTEMPTS
    ) {
      mmkv.delete(key);
    }
  }
};
