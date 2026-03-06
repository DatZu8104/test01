import axios from "./axios";
import { withSentryLog } from "./Logger";
export interface ProgressReportParams {
  from: number;
  to: number;
  page?: number;
  per_page?: number;
  project_id: string;
}

export type ProgressReportTask = {
  issue_id: string;
  title: string;
  assignee: string;
  status: string;
  assignee_profile_url: string;
  completion_date: string;
  due_date: string;
  created_date: string;
};

export interface ProgressReportResponse {
  from: number;
  to: number;
  page: number;
  per_page: number;
  total: number;
  project_id: string;
  tasks: ProgressReportTask[];
}

export interface exportProgressReportParams {
  project_id: string;
  date_range: {
    start: number;
    end: number;
  };
}

export interface exportProgressReportResponse {
  message: string;
  status: string;
  project_id: string;
  presigned_url?: string;
}

export const getProgressReport = withSentryLog(
  async (params: ProgressReportParams) => {
    const response = await axios.get<ProgressReportResponse>("/report/tasks", {
      params,
    });
    return response.data;
  },
);

export const generateCSVFile = withSentryLog(
  async (params: ProgressReportParams) => {
    const response = await axios.get<{ presigned_url: string }>(
      "/report/tasks/csv",
      {
        params,
      },
    );

    return response.data;
  },
);

export const exportProgressReport = withSentryLog(
  async (params: exportProgressReportParams) => {
    const response = await axios.post<exportProgressReportResponse>(
      "/report/export",
      params,
    );
    return response.data;
  },
);
