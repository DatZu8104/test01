/* eslint-disable react-hooks/rules-of-hooks */
import { getTaskById, Issue, IssueFields } from "@/api/task";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { useGetJiraCustomField } from "@/hooks/react-query/useGetJiraCustomField";
import userGetUsers from "@/hooks/react-query/useGetUsers";
import { formatDate } from "@/libs/utils";
import { projectState } from "@/recoil/projectState";
import { highlightSearchText } from "@/utils/highlightText";
import { isAdmin, isObserver, isSuperAdmin } from "@/utils/roles";
import { useQuery } from "@tanstack/react-query";
import classNames from "classnames";
import { Image } from "expo-image";
import { useTranslation } from "react-i18next";
import { TouchableOpacity, View } from "react-native";
import { useAuth0 } from "react-native-auth0";
import * as Progress from "react-native-progress";
import { useRecoilValue } from "recoil";
import AsyncImage from "./AsyncImage";
import CustomCheckBox from "./CustomCheckBox";
import { Box } from "./ui/box";
import { Card } from "./ui/card";
import { HStack } from "./ui/hstack";
import { Text } from "./ui/text";
import { VStack } from "./ui/vstack";

export type TaskProps = {
  issue: IssueFields;
  overdue?: boolean;
  onPress?: (issue?: Issue) => void;
  onLongPress?: (issue?: Issue) => void;
  disabled?: boolean;
  searchQuery?: string;
  isLastItem?: boolean;
};

// TODO: Update name to match with react hook rules
export const verifyTask = (issue: IssueFields) => {
  const project = useRecoilValue(projectState);
  const { data: user } = useGetCurrentUser();
  const { data: users } = userGetUsers(project?.jiraProjectId || "");
  const { data: jiraCustomField } = useGetJiraCustomField(
    project!.jiraProjectId,
  );
  const { user: auth0User } = useAuth0();
  const externalAssigneeUserId = jiraCustomField?.externalAssigneeUserId;
  const externalReporterUserId = jiraCustomField?.externalReporterUserId;
  const externalAssignee =
    issue.fields?.[externalAssigneeUserId as string] || issue.external_assignee;
  const externalReporter =
    issue.fields?.[externalReporterUserId as string] || issue.external_reporter;
  const assignee = users?.find((_user) =>
    externalAssignee?.includes(_user.user_uuid),
  );
  const reporter = users?.find((_user) =>
    externalReporter?.includes(_user.user_uuid),
  );
  const isReporter = reporter?.user_uuid === user?.user_uuid;
  const isAssignee = assignee?.user_uuid === user?.user_uuid;

  const hasPermission =
    isAdmin(auth0User!.role) ||
    isObserver(auth0User!.role) ||
    isSuperAdmin(auth0User!.role) ||
    isAssignee ||
    isReporter;

  return { user, hasPermission, assignee, reporter };
};

const Task = ({
  issue,
  onPress,
  onLongPress,
  overdue = false,
  disabled = false,
  searchQuery,
  isLastItem,
}: TaskProps) => {
  const { t } = useTranslation("project");
  const { assignee } = verifyTask(issue);

  return (
    <TouchableOpacity
      disabled={disabled}
      className="w-full p-1"
      onPress={onPress}
      onLongPress={() => onLongPress?.(issue)}
    >
      <Card
        className="min-w-[240] bg-white"
        style={
          !isLastItem && {
            borderBottomWidth: 0.5,
            borderBottomColor: "#B3B3B3",
          }
        }
      >
        <HStack className="flex justify-start items-center gap-4">
          <CustomCheckBox active={!!(issue.fields?.status?.name === "Done")} />
          <VStack className="flex-1 gap-2">
            <Box className="w-full">
              {searchQuery ? (
                highlightSearchText({
                  text: issue.fields?.summary || issue.summary || "",
                  searchQuery,
                  highlightStyle: { color: "#404040", fontWeight: "bold" },
                  defaultStyle: { color: "#1F2937" },
                  numberOfLines: 1,
                  ellipsizeMode: "tail",
                  fontSize: 18,
                })
              ) : (
                <Text
                  numberOfLines={1}
                  className="color-typography-500 font-semibold text-lg"
                  isTruncated
                >
                  {issue.fields?.summary || issue.summary}
                </Text>
              )}
            </Box>
            <HStack className="justify-between items-center gap-1">
              <HStack className="gap-2 items-center w-[120px]">
                <Image
                  source={require("@/assets/images/user.svg")}
                  style={{ width: 20, height: 20, tintColor: "#8C8C8C" }}
                  contentFit="contain"
                />
                {searchQuery ? (
                  <Box>
                    {highlightSearchText({
                      text: assignee?.display_name || t("tasks.unassigned"),
                      searchQuery,
                      highlightStyle: { color: "#404040", fontWeight: "bold" },
                      defaultStyle: { color: "#8C8C8C" },
                      numberOfLines: 1,
                      ellipsizeMode: "tail",
                    })}
                  </Box>
                ) : (
                  <Text
                    className="color-typography-500 text-base flex-1"
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {assignee?.display_name || t("tasks.unassigned")}
                  </Text>
                )}
              </HStack>
              {(issue.fields?.duedate || issue.duedate || issue.due_date) && (
                <HStack className="gap-1 items-center flex-shrink-0">
                  <Image
                    source={require("@/assets/images/calendar.svg")}
                    style={{
                      width: 20,
                      height: 20,
                    }}
                    contentFit="contain"
                  />
                  <Text
                    size="md"
                    className={classNames(
                      !overdue && "color-[#737373]",
                      overdue && "color-error-500",
                    )}
                  >
                    {formatDate(
                      issue.fields?.duedate || issue.duedate || issue.due_date,
                    )}
                  </Text>
                </HStack>
              )}
            </HStack>
          </VStack>
          <View className="w-[50] h-[50]">
            {issue?.pin?.presigned_url != undefined && (
              <AsyncImage
                className="rounded-lg overflow-hidden"
                style={{ width: 48, height: 48 }}
                source={{ uri: issue.pin.presigned_url }}
                resizeMode="cover"
              />
            )}
          </View>
        </HStack>
      </Card>
    </TouchableOpacity>
  );
};

export const AsyncTask = ({
  id,
  onLongPress,
  onPress,
  disabled = false,
}: {
  id: string;
  onLongPress?: TaskProps["onLongPress"];
  onPress?: TaskProps["onPress"];
  disabled?: TaskProps["disabled"];
}) => {
  const { data, isLoading, refetch, error } = useQuery({
    queryKey: ["getTasksByJql", id],
    queryFn: () => getTaskById(id),
  });

  if (isLoading || !data) {
    return (
      <Box className="w-full p-1">
        <Card className="rounded-xl min-w-[240] bg-white border border-gray-300 flex justify-center items-center">
          <Progress.Circle size={30} borderWidth={3} indeterminate={true} />
        </Card>
      </Box>
    );
  }

  return (
    <Task
      disabled={disabled}
      issue={data}
      onLongPress={() => onLongPress?.(data)}
      onPress={() => onPress?.(data)}
    />
  );
};

export default Task;
