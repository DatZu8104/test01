import Constants from "expo-constants";
import * as FileSystem from "expo-file-system";
import type { ImagePickerAsset } from "expo-image-picker";
import axios from "./axios";
import { withSentryLog } from "./Logger";
global.Buffer = require("buffer").Buffer;

const username = process.env.EXPO_PUBLIC_TASK_USERNAME || "";
const token = Constants.expoConfig?.extra?.TASK_TOKEN;
if (!token) {
  throw new Error("Authentication token is missing from configuration.");
}
const auth = btoa(`${username}:${token}`);

export const TASK_DONE_TRANSITION = "41";
export const isTaskDone = (task: Issue | undefined | null) =>
  task?.fields?.status?.name === "Done";

const PATH = "/jira";
const DEFAULT_TASK_ATTACHMENT_MAX_SIZE_MB = 10;

const parsedAttachmentLimit = Number(
  process.env.EXPO_PUBLIC_TASK_ATTACHMENT_MAX_SIZE_MB ||
    DEFAULT_TASK_ATTACHMENT_MAX_SIZE_MB,
);
export const TASK_ATTACHMENT_MAX_SIZE_MB =
  Number.isFinite(parsedAttachmentLimit) && parsedAttachmentLimit > 0
    ? parsedAttachmentLimit
    : DEFAULT_TASK_ATTACHMENT_MAX_SIZE_MB;
export const TASK_ATTACHMENT_MAX_SIZE_BYTES =
  TASK_ATTACHMENT_MAX_SIZE_MB * 1024 * 1024;

const formatBytesToMb = (bytes: number) => (bytes / (1024 * 1024)).toFixed(2);

export class AttachmentTooLargeError extends Error {
  readonly code = "ATTACHMENT_TOO_LARGE";
  readonly fileSizeBytes: number;
  readonly maxSizeBytes: number;

  constructor(fileSizeBytes: number, maxSizeBytes: number) {
    super(
      `Attachment is ${formatBytesToMb(fileSizeBytes)} MB, max allowed is ${formatBytesToMb(maxSizeBytes)} MB.`,
    );
    this.name = "AttachmentTooLargeError";
    this.fileSizeBytes = fileSizeBytes;
    this.maxSizeBytes = maxSizeBytes;
  }
}

export const isAttachmentTooLargeError = (
  error: unknown,
): error is AttachmentTooLargeError => error instanceof AttachmentTooLargeError;

export type JiraCustomField = {
  externalAssigneeUserId: string;
  externalReporterUserId: string;
  externalUpdaterUserId: string;
  keyplanId: string;
  taskIssueType: string;
};

export type GetTaskResponse = {
  expand: string;
  startAt: number;
  maxResults: number;
  total: number;
  issues: Issue[];
};

export type Issue = {
  expand: string;
  id: string;
  self: string;
  key: string;
  fields: IssueFields;
  externalAssigneeUserId: string;
};

export type IssueFields = {
  summary: string;
  project: {
    id: string;
  };
  description: {
    content: {
      content: {
        text: string;
        type: string;
      }[];
      type: string;
    }[];
    type: string;
    version: number;
  };
  status: {
    name: string;
    id: string;
  };
  duedate: string;
  attachment: {
    author: {
      self: string;
      accountId: string;
      emailAddress: string;
      avatarUrls: Record<string, string>;
      displayName: string;
      active: boolean;
      timeZone: string;
      accountType: string;
    };
    content: string;
    created: string;
    filename: string;
    id: string;
    mimeType: string;
    self: string;
    size: number;
    thumbnail: string;
  }[];
} & Record<string, any>;

export type CreateTaskResponse = {
  id: string;
  key: string;
  self: string;
};

export type JiraField = {
  id: string;
  name: string;
  custom: boolean;
  schema?: {
    type: string;
    custom?: string;
  };
};

export type JiraFieldsResponse = JiraField[];
export type JiraFieldMap = {
  externalAssigneeUserId: string;
  externalReporterUserId: string;
  externalUpdaterUserId: string;
  keyplanId: string;
  taskIssueType: string;
};

const getJiraFields = async (): Promise<JiraField[]> => {
  const response = await axios.get<JiraFieldsResponse>(`${PATH}/field`, {
    headers: {
      Authorization: `Basic ${auth}`,
    },
  });

  return response.data;
};

export const generateJiraFieldMap = withSentryLog(
  async (projectId: string): Promise<JiraFieldMap> => {
    const fields = await getJiraFields();

    // Filter fields by name patterns and project context
    const externalAssigneeField = fields.find(
      (field) =>
        field.custom &&
        field.name.toLowerCase().includes("assignee") &&
        field.name.toLowerCase().includes("external"),
    );

    // Filter fields by name patterns and project context
    const externalUpdaterField = fields.find(
      (field) =>
        field.custom &&
        field.name.toLowerCase().includes("updater") &&
        field.name.toLowerCase().includes("external"),
    );

    const externalReporterField = fields.find(
      (field) =>
        field.custom &&
        field.name.toLowerCase().includes("reporter") &&
        field.name.toLowerCase().includes("external"),
    );

    const keyplanField = fields.find(
      (field) => field.custom && field.name.toLowerCase().includes("keyplan"),
    );

    // For task issue type, we might need to get issue types for the specific project
    const issueTypesResponse = await axios.get(`${PATH}/project/${projectId}`, {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    });

    const taskIssueType = issueTypesResponse?.data?.issueTypes?.find(
      (issueType: any) => issueType.name.toLowerCase().includes("task"),
    )?.id;

    return {
      externalAssigneeUserId: externalAssigneeField?.id || "",
      externalReporterUserId: externalReporterField?.id || "",
      externalUpdaterUserId: externalUpdaterField?.id || "",
      keyplanId: keyplanField?.id || "",
      taskIssueType,
    };
  },
);

const getTasksByJql = withSentryLog(async (jql: string) => {
  const response = await axios.get<GetTaskResponse>(
    `${PATH}/search/jql?jql=${jql}&fields=*all`,
    {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    },
  );

  return response.data;
});

const getTaskById = withSentryLog(async (id: string) => {
  try {
    const response = await axios.get<Issue>(`${PATH}/issue/${id}`, {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    });
    return response.data;
  } catch (error: any) {
    if (error.isAxiosError && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
});

const createTask = withSentryLog(async (task: IssueFields) => {
  const response = await axios.post<CreateTaskResponse>(
    `${PATH}/issue`,
    {
      fields: task,
    },
    {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    },
  );
  return response.data;
});

const updateTask = withSentryLog(async (task: IssueFields, taskId: string) => {
  const response = await axios.put<CreateTaskResponse>(
    `${PATH}/issue/${taskId}`,
    {
      fields: task,
    },
    {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    },
  );

  return response.data;
});

const transitionTask = withSentryLog(async ({ taskId }: { taskId: string }) => {
  const transitionsResponse = await axios.get(
    `${PATH}/issue/${taskId}/transitions`,
    {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    },
  );

  const doneTransition = transitionsResponse.data.transitions.find(
    (transition: any) => transition.name.toLowerCase() === "done",
  );

  if (!doneTransition) {
    throw new Error("Done transition not found");
  }

  const transition = doneTransition.id;
  const response = await axios.post<CreateTaskResponse>(
    `${PATH}/issue/${taskId}/transitions`,
    {
      transition: {
        id: transition,
      },
    },
    {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    },
  );
  return response.data;
});

type AttachmentUploadFile = Pick<ImagePickerAsset, "uri"> & {
  fileName?: string;
  name?: string;
  mimeType?: string;
  type?: string;
  size?: number;
  fileSize?: number;
};

const guessMimeTypeFromName = (name?: string) => {
  const extension = name?.split(".").pop()?.toLowerCase();
  if (!extension) {
    return "application/octet-stream";
  }
  if (extension === "pdf") return "application/pdf";
  if (["jpg", "jpeg"].includes(extension)) return "image/jpeg";
  if (extension === "png") return "image/png";
  if (extension === "heic") return "image/heic";
  if (extension === "mov") return "video/quicktime";
  if (extension === "mp4") return "video/mp4";
  return "application/octet-stream";
};

const uploadAttachment = withSentryLog(
  async ({
    file,
    issueId,
  }: {
    file: AttachmentUploadFile;
    issueId: string;
  }) => {
    const attachmentSize =
      file.size ||
      file.fileSize ||
      (await FileSystem.getInfoAsync(file.uri, { size: true })
        .then((info) =>
          info.exists && typeof info.size === "number" ? info.size : undefined,
        )
        .catch(() => undefined));

    if (
      typeof attachmentSize === "number" &&
      attachmentSize > TASK_ATTACHMENT_MAX_SIZE_BYTES
    ) {
      throw new AttachmentTooLargeError(
        attachmentSize,
        TASK_ATTACHMENT_MAX_SIZE_BYTES,
      );
    }

    const formData = new FormData();
    const resolvedName =
      file.fileName || file.name || file.uri.split("/").pop() || "attachment";
    const resolvedType =
      file.mimeType || file.type || guessMimeTypeFromName(resolvedName);
    // @ts-expect-error: special react native format for form data
    formData.append("file", {
      uri: file.uri,
      name: resolvedName,
      type: resolvedType,
    });
    const response = await axios.post(
      `${PATH}/issue/${issueId}/attachments`,
      formData,
      {
        headers: {
          Authorization: `Basic ${auth}`,
          "X-Atlassian-Token": "nocheck",
          "Content-Type": "multipart/form-data",
        },
      },
    );

    return response.data;
  },
);

const getAttachmentUrl = withSentryLog(
  async (url: string, mimeType?: string) => {
    try {
      const response = await fetch(url, {
        headers: {
          Authorization: `Basic ${auth}`,
        },
      });

      const buffer = await response.arrayBuffer();
      const resolvedMimeType =
        mimeType || response.headers.get("content-type") || "image/jpeg";

      return `data:${resolvedMimeType};base64,${Buffer.from(buffer).toString("base64")}`;
    } catch {
      return "";
    }
  },
);

const sanitizeAttachmentName = (name: string) =>
  name.replace(/[^a-zA-Z0-9._-]/g, "_");

const downloadAttachment = withSentryLog(
  async (url: string, fileName: string) => {
    if (!FileSystem.cacheDirectory) {
      throw new Error("Cache directory is unavailable.");
    }

    const safeName = sanitizeAttachmentName(fileName || "attachment");
    const destination = `${FileSystem.cacheDirectory}${Date.now()}-${safeName}`;

    const response = await FileSystem.downloadAsync(url, destination, {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    });

    return response.uri;
  },
);

const deleteAttachment = withSentryLog(async (attachmentId: string) => {
  await axios.delete(`${PATH}/attachment/${attachmentId}`, {
    headers: {
      Authorization: `Basic ${auth}`,
    },
  });
});

export const deleteTask = withSentryLog(async (id: string) => {
  const response = await axios.delete(`${PATH}/issue/${id}`, {
    headers: {
      Authorization: `Basic ${auth}`,
    },
  });

  const data = response.request.responseURL;

  return data;
});

export {
  createTask,
  getAttachmentUrl,
  downloadAttachment,
  deleteAttachment,
  getTaskById,
  getTasksByJql,
  transitionTask,
  updateTask,
  uploadAttachment,
};
