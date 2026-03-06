import axios from "./axios";
import { withSentryLog } from "./Logger";

export type Pin = {
  cx: number;
  cy: number;
  r: number;
  presigned_url: string;
  thumbnail_url?: string;
  id?: number;
  type?: "task" | "image";
  keyplan_id: string;
  taskId: string;
  created_at: string;
  photo_created_by?: string;
  updated_at?: string;
};

export type Keyplan = {
  presigned_url: string;
  id: string;
  project_id: string;
  created_at: string;
  object_key: string;
  miscellaneous: {
    filename: string;
  };
  level: number;
};

export type Thumbnail = {
  id: string;
  keyplan_id: string;
  presigned_url: string;
};

export type KeyplanInput = {
  content: string; // base64 encoded file content
  filename: string;
  filesize: string;
  filetype: string;
  uploadDate: string; // ISO date string
  project: number | string;
  metadata: {
    filename: string;
    filesize: string;
    filetype: string;
    uploadDate: string;
  };
  resourceType: string;
};

export type ParamUpdateKeyPlan = Pick<
  KeyplanInput,
  "content" | "filename" | "metadata"
>;

const PATH = "/keyplans";

export const getKeyPlans = withSentryLog(
  async (projectIds: string[], objectKey?: string) => {
    const params: {
      projectIds: string;
      returnPin: boolean;
      object_key?: string;
    } = {
      projectIds: projectIds.join(","),
      returnPin: false,
    };

    if (objectKey) {
      params.object_key = objectKey;
    }

    const response = await axios.get<{
      keyplans: Keyplan[];
      thumbnails: Thumbnail[];
    }>(`${PATH}`, {
      params,
    });

    const keyplans = response.data.keyplans.map((keyplan) => {
      const thumbnail = response.data.thumbnails.find(
        (thumbnail) => thumbnail.keyplan_id === keyplan.id,
      );
      return {
        ...keyplan,
        thumbnail: thumbnail?.presigned_url,
      };
    });

    return {
      keyplans,
    };
  },
);

export const getPins = withSentryLog(async (keyplanId?: string) => {
  const response = await axios.get<{
    pins: Pin[];
    count: number;
  }>("/pins", {
    params: {
      keyplanId,
    },
  });

  return response.data;
});

export const createPins = withSentryLog(
  async ({
    coordinate,
    taskId,
    keyplanId,
  }: {
    coordinate: Omit<Pin, "id" | "presigned_url" | "created_at">;
    taskId: string | null;
    keyplanId: string;
  }) => {
    const response = await axios.post("/pins", {
      taskId: taskId,
      keyplanId,
      miscellaneous: JSON.stringify({
        ...coordinate,
      }),
    });
    return response.data;
  },
);

// Additional utility functions for the new API patterns
export const getPinsByKeyplan = withSentryLog(async (keyplanId: string) => {
  return getPins(keyplanId);
});

export const getAllPins = withSentryLog(async () => {
  return getPins();
});

export const getPinsByTaskId = withSentryLog(async (taskId: string) => {
  const response = await axios.get<{
    pins: Pin[];
    count: number;
  }>("/pins", {
    params: {
      taskId,
    },
  });

  return response.data;
});

export const updatePin = withSentryLog(
  async (pinId: number, miscellaneous: any) => {
    const response = await axios.put(`/pins/${pinId}`, {
      miscellaneous: JSON.stringify(miscellaneous),
    });
    return response.data;
  },
);

export const createKeyplan = withSentryLog(
  async (keyplan: KeyplanInput): Promise<{ data: Keyplan; status: number }> => {
    const response = await axios.put<Keyplan>("/s3", keyplan);
    return { data: response.data, status: response.status };
  },
);

export const createKeyplans = withSentryLog(
  async (
    keyplans: KeyplanInput[],
  ): Promise<{ data: Keyplan; status: number }[]> => {
    // Create keyplans sequentially to avoid overwhelming the server
    const results: { data: Keyplan; status: number }[] = [];
    for (const keyplan of keyplans) {
      const result = await createKeyplan(keyplan);
      results.push(result);
    }
    return results;
  },
);

export const deleteKeyPlan = withSentryLog(
  async (keyplanId: string): Promise<{ data: Keyplan; status: number }> => {
    const response = await axios.delete<Keyplan>(`/keyplans/${keyplanId}`);
    return { data: response.data, status: response.status };
  },
);

export const updateKeyPlan = withSentryLog(
  async (
    keyplanId: string,
    param: ParamUpdateKeyPlan,
  ): Promise<{ data: Keyplan; status: number }> => {
    const response = await axios.put<Keyplan>(`/keyplans/${keyplanId}`, param);
    return { data: response.data, status: response.status };
  },
);
