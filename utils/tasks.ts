import { Issue, JiraFieldMap } from "@/api/task";

// Extended Issue type with additional fields that might come from API
type ExtendedIssue = Issue & {
  external_assignee?: string;
  external_reporter?: string;
};

export const makeGetTaskExternalAssigneeCustomField = (
  jiraCustomField: JiraFieldMap | undefined,
) => {
  return (task: ExtendedIssue | null | undefined) => {
    if (!jiraCustomField || !task) return "";

    return (
      task.fields?.[jiraCustomField.externalAssigneeUserId] ||
      task.external_assignee ||
      ""
    );
  };
};

export const makeGetTaskExternalReporterCustomField = (
  jiraCustomField: JiraFieldMap | undefined,
) => {
  return (task: ExtendedIssue | null | undefined) => {
    if (!jiraCustomField || !task) return "";

    return (
      task.fields?.[jiraCustomField.externalReporterUserId] ||
      task.external_reporter ||
      ""
    );
  };
};

export const makeGetTaskExternalUpdaterCustomField = (
  jiraCustomField: JiraFieldMap | undefined,
) => {
  return (task: Issue | null | undefined) => {
    if (!jiraCustomField || !task) return "";

    return task.fields[jiraCustomField.externalUpdaterUserId] || "";
  };
};

export const makeGetTaskKeyplanCustomField = (
  jiraCustomField: JiraFieldMap | undefined,
) => {
  return (task: Issue | null | undefined) => {
    if (!jiraCustomField || !task) return "";

    return task.fields[jiraCustomField.keyplanId] || "";
  };
};

export const makeGetTaskTaskIssueTypeCustomField = (
  jiraCustomField: JiraFieldMap | undefined,
) => {
  return (task: Issue | null | undefined) => {
    if (!jiraCustomField || !task) return "";

    return task.fields[jiraCustomField.taskIssueType] || "";
  };
};
