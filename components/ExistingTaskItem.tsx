import { Issue } from "@/api/task";
import { Image } from "@/components/ui/image";
import { Ionicons } from "@expo/vector-icons";
import { format } from "date-fns";
import React, { memo } from "react";
import { useTranslation } from "react-i18next";
import { Text, TouchableOpacity, View } from "react-native";
import CalendarIcon from "./svg/CalendarIcon";
interface User {
  user_uuid: string;
  display_name: string;
}

interface JiraCustomField {
  externalAssigneeUserId?: string;
}

interface ExistingTaskItemProps {
  issue: Issue;
  onPress: (task: Issue) => void;
  users?: User[];
  jiraCustomField?: JiraCustomField;
  attachmentUrl?: string;
}

const ExistingTaskItem = memo(
  ({
    issue,
    onPress,
    users,
    jiraCustomField,
    attachmentUrl,
  }: ExistingTaskItemProps) => {
    const { t } = useTranslation("project");
    const DATE_FORMAT = "d MMM, yyyy";

    const externalAssigneeUserId = jiraCustomField?.externalAssigneeUserId;
    const externalAssignee =
      issue.fields?.[externalAssigneeUserId as string] ||
      issue.fields.external_assignee;
    const assignee = users?.find((_user) =>
      externalAssignee?.includes(_user.user_uuid),
    );

    return (
      <TouchableOpacity
        key={issue.id}
        onPress={() => onPress(issue)}
        className="mx-4 border-b border-[#E6E6E6] py-2"
      >
        <View className="flex-row justify-between items-center">
          <View className="flex-1">
            <Text className="font-semibold text-lg text-black mb-2">
              {issue.fields.summary}
            </Text>
            <View className="flex-row items-center mb-2 gap-1">
              <View className="flex-shrink-0">
                <Ionicons name="person" size={16} color="#8C8C8C" />
              </View>
              <Text
                className={`text-base text-[#8C8C8C] ${
                  issue.fields.duedate ? "w-32" : "w-[80%]"
                }`}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {assignee?.display_name || t("tasks.unassigned")}
              </Text>

              {issue.fields?.duedate && (
                <>
                  <View className="flex-shrink-0">
                    <CalendarIcon size={16} color="#8C8C8C" />
                  </View>
                  <Text className="text-base text-[#8C8C8C] flex-shrink-0">
                    {format(
                      new Date(issue.fields?.duedate || issue.fields.duedate),
                      DATE_FORMAT,
                    )}
                  </Text>
                </>
              )}
            </View>
          </View>
          {attachmentUrl && (
            <Image
              source={{ uri: attachmentUrl }}
              className="w-12 h-12 rounded-lg border border-[#DDDCDB] mr-7"
            />
          )}
        </View>
      </TouchableOpacity>
    );
  },
  (prevProps, nextProps) => {
    // Custom comparison - only re-render if issue ID or data changes
    return (
      prevProps.issue.id === nextProps.issue.id &&
      prevProps.users === nextProps.users &&
      prevProps.jiraCustomField === nextProps.jiraCustomField &&
      prevProps.attachmentUrl === nextProps.attachmentUrl
    );
  },
);

ExistingTaskItem.displayName = "ExistingTaskItem";

export default ExistingTaskItem;
