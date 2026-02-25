import { getProgressReport, ProgressReportTask } from "@/api/progress_report";
import Container from "@/components/Container";
import ExpandableCard from "@/components/ExpandableCard";
import LoadingIndicator from "@/components/LoadingIndicator";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import { useExportProgressReport } from "@/hooks/react-query/useExportProgressResport";
import { exportedFileState } from "@/recoil/exportFileState";
import { projectState } from "@/recoil/projectState";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import classNames from "classnames";
import { ImageBackground } from "expo-image";
import * as Notifications from "expo-notifications";
import {
  router,
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import { Calendar, ChevronRight, FileSpreadsheet } from "lucide-react-native";
import moment from "moment";
import { memo, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  FlatList,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRecoilState, useRecoilValue } from "recoil";

// const downloadAndShare = async (params: ProgressReportParams) => {
//   try {
//     const response = await generateCSVFile(params);
//
//     if (!response.presigned_url) {
//       throw new Error("No presigned URL found");
//     }
//
//     const fileUrl = response.presigned_url; // CSV file online
//     const fileUri = FileSystem.cacheDirectory + "data.csv";
//
//     const { uri } = await FileSystem.downloadAsync(fileUrl, fileUri);
//
//     if (await Sharing.isAvailableAsync()) {
//       await Sharing.shareAsync(uri, {
//         mimeType: "text/csv",
//         dialogTitle: "Share CSV File",
//       });
//     } else {
//       alert("Sharing is not available on this device");
//     }
//   } catch (err) {
//     console.log("Error sharing file:", err);
//   }
// };

const Header = memo(() => {
  const { t } = useTranslation("project");
  const router = useRouter();
  const { title, subtitle, from, to } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const [isMoreOptionsVisible, setIsMoreOptionsVisible] = useState(false);
  const project = useRecoilValue(projectState);
  const [exportedFile, setExportedFile] = useRecoilState(exportedFileState);

  // Use the same hook - it shares state with the main component
  const { refetch: refetchProgressReport } = useExportProgressReport({
    project_id: project!.jiraProjectId,
    date_range: {
      start: new Date(from as string).getTime(),
      end: new Date(to as string).getTime(),
    },
  });

  const Overlay = () => (
    <Box style={[StyleSheet.absoluteFill, { zIndex: 8, flex: 1 }]}>
      <TouchableOpacity
        className="flex-1"
        onPress={() => {
          setIsMoreOptionsVisible(false);
        }}
      >
        <Box />
      </TouchableOpacity>
    </Box>
  );

  return (
    <>
      {isMoreOptionsVisible && <Overlay />}
      <Box
        style={{ paddingTop: insets.top }}
        className="bg-secondary-100 border-b border-b-gray-300"
      >
        <Container
          as={HStack}
          className="items-center pt-4 pb-2 relative mx-2 justify-between"
        >
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons
              name="chevron-back-outline"
              size={16}
              color={tailwindColors.typography[800]}
            />
          </TouchableOpacity>
          <VStack className="justify-center items-center">
            <Text size="lg" className="text-center color-typography-black">
              {title}
            </Text>
            <Text size="sm" className="color-typography-600">
              {subtitle}
            </Text>
          </VStack>
          <TouchableOpacity
            onPress={() => setIsMoreOptionsVisible(!isMoreOptionsVisible)}
          >
            <Ionicons
              name="ellipsis-horizontal"
              size={24}
              color={tailwindColors.typography[800]}
            />
          </TouchableOpacity>
          {isMoreOptionsVisible && (
            <Box className="absolute right-0 -bottom-[200%] z-10 bg-white rounded-lg px-4 py-2 border border-background-0">
              <VStack>
                <TouchableOpacity
                  onPress={() => {
                    Alert.alert(
                      t("progressReport.generatingReportTitle"),
                      t("progressReport.generatingReportMessage"),
                      [
                        {
                          text: t("progressReport.okay"),
                          style: "default",
                          onPress: async () => {
                            setExportedFile({
                              ...exportedFile,
                              export_id: "",
                              presigned_url: "",
                              download_link: "",
                              isPending: true,
                            });
                            refetchProgressReport();
                          },
                        },
                      ],
                    );
                    setIsMoreOptionsVisible(false);
                  }}
                  className="flex-row items-center gap-4 py-2"
                >
                  <FileSpreadsheet
                    size={20}
                    color={tailwindColors.typography[800]}
                  />
                  <Text>{t("progressReport.exportToExcel")}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  className="flex-row items-center gap-4 py-2"
                  onPress={() => {
                    router.back();
                  }}
                >
                  <Calendar size={20} color={tailwindColors.typography[800]} />
                  <Text>{t("progressReport.changeDateRange")}</Text>
                </TouchableOpacity>
              </VStack>
            </Box>
          )}
        </Container>
      </Box>
    </>
  );
});

const TaskCard = ({
  completed,
  title,
  assigneeName,
  assigneeAvatar,
}: {
  title: string;
  assigneeName: string;
  assigneeAvatar: string;
  completed?: boolean;
}) => {
  const { t } = useTranslation("project");
  return (
    <VStack className="border border-gray-300 rounded-xl py-2 px-4 gap-2">
      <HStack className="items-center justify-between">
        <Text
          size="md"
          className={classNames(
            "font-semibold",
            completed && "line-through color-typography-500",
            !completed && "color-typography-800",
          )}
        >
          {title}
        </Text>
        <ChevronRight size={20} color={tailwindColors.typography[500]} />
      </HStack>
      <HStack>
        <Box className="items-center flex-1 justify-start flex-row gap-4 flex-wrap">
          {assigneeName ? (
            <>
              <HStack className="items-center bg-background-100 rounded-full mt-1 pr-2 py-1 gap-2 flex">
                {assigneeAvatar && (
                  <Image
                    source={{
                      uri: assigneeAvatar,
                    }}
                    className="w-[24] h-[24] rounded-full"
                  />
                )}
                <Text
                  className={classNames(
                    "text-typography-500",
                    !assigneeAvatar && "pl-2",
                  )}
                >
                  {assigneeName}
                </Text>
              </HStack>
              {/* <Text className="px-3 py-1 bg-error-0 text-error-600 rounded-full">
            Overdue 1d
          </Text> */}
            </>
          ) : (
            <Text className="px-3 py-1 bg-background-100 text-typography-500 rounded-full">
              {t("tasks.unassigned")}
            </Text>
          )}
        </Box>
      </HStack>
    </VStack>
  );
};

const ProgressReportScreen = () => {
  const { t } = useTranslation("project");
  const project = useRecoilValue(projectState);
  const { title, subtitle, from, to } = useLocalSearchParams();
  const exportedFile = useRecoilValue(exportedFileState);
  const [hasNotificationPermission, setHasNotificationPermission] =
    useState(true);

  const checkNotificationPermission = useCallback(async () => {
    try {
      const { status } = await Notifications.getPermissionsAsync();
      setHasNotificationPermission(status === "granted");
    } catch {
      setHasNotificationPermission(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      checkNotificationPermission();
    }, [checkNotificationPermission]),
  );

  const {
    data: tasks,
    isLoading,
    error,
    refetch: refetchTasks,
  } = useQuery({
    queryKey: ["REPORT_TASKS", project?.jiraProjectId],
    queryFn: async () => {
      let page = 1;
      const per_page = 100;
      let tasks: ProgressReportTask[] = [];
      let total = 0;
      do {
        const response = await getProgressReport({
          project_id: project!.jiraProjectId,
          page: page,
          per_page: per_page,
          from: new Date(from as string).getTime(),
          to: new Date(to as string).getTime(),
        });
        total = response.total;
        tasks = tasks.concat(response.tasks);
        page++;
      } while ((page - 1) * per_page < total);

      return tasks;
    },
    enabled: !!project?.jiraProjectId,
    gcTime: 0,
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  useFocusEffect(
    useCallback(() => {
      refetchTasks();
    }, [refetchTasks]),
  );

  const { completedTasks, createdTasks, dueTasks } = tasks?.reduce<{
    completedTasks: ProgressReportTask[];
    createdTasks: ProgressReportTask[];
    dueTasks: ProgressReportTask[];
  }>(
    (acc, task) => {
      const {
        completion_date: completionDate,
        due_date: dueDate,
        created_date: createdDate,
      } = task;
      if (completionDate) {
        acc.completedTasks.push(task);

        return acc;
      }
      if (from && to && moment(dueDate).isBetween(moment(from), moment(to))) {
        acc.dueTasks.push(task);

        return acc;
      }

      if (createdDate) {
        acc.createdTasks.push(task);
      }

      return acc;
    },
    { completedTasks: [], createdTasks: [], dueTasks: [] },
  ) || { completedTasks: [], createdTasks: [], dueTasks: [] };

  const insets = useSafeAreaInsets();

  if (isLoading) {
    return <LoadingIndicator mode="light" />;
  }

  return (
    <Box style={{ paddingBottom: insets.bottom }} className="flex-1 bg-white">
      <Header />
      <Container className="flex-1 py-4 bg-white">
        {!hasNotificationPermission && (
          <Box className="rounded-xl border border-error-200 bg-error-50 p-3 mb-3">
            <Text className="text-error-700">
              {t("progressReport.exportNotificationPermissionWarningPrefix", {
                defaultValue: "Please enable notifications in your ",
              })}
              <Text
                className="underline text-error-700"
                onPress={() => Linking.openSettings()}
              >
                {t("progressReport.systemSettingsLabel", {
                  defaultValue: "System Settings",
                })}
              </Text>
              {t("progressReport.exportNotificationPermissionWarningSuffix", {
                defaultValue: " to receive export completion alerts",
              })}
            </Text>
          </Box>
        )}
        <Box className="bg-white rounded-xl overflow-hidden mb-4">
          <ImageBackground
            source={{ uri: project?.thumbnailUrl }}
            style={{
              height: 150,
              width: "100%",
            }}
          >
            <Box
              style={{ backgroundColor: "rgba(27,62,114,0.6)" }}
              className="absolute top-0 left-0 right-0 bottom-0 flex items-center justify-end p-4"
            >
              <Heading
                size="xl"
                className="color-white text-start border-b border-b-white py-4 w-full"
              >
                {project?.name}
              </Heading>
              <HStack className="justify-between w-full pt-4 pb-2 flex-wrap">
                <Text size="sm" className="color-white">
                  {title}
                </Text>
                <Text size="sm" className="color-white">
                  {subtitle}
                </Text>
              </HStack>
            </Box>
          </ImageBackground>
        </Box>
        <ScrollView>
          {completedTasks.length > 0 && (
            <ExpandableCard
              title={
                <Text size="lg" className="color-typography-900">
                  {t("progressReport.completedTasks")}{" "}
                  {completedTasks?.length && (
                    <Text size="lg" className="color-typography-500">
                      ({completedTasks.length})
                    </Text>
                  )}
                </Text>
              }
            >
              <FlatList
                data={completedTasks}
                keyExtractor={(item) =>
                  item.issue_id.toString() + item.title + item.assignee
                }
                scrollEnabled={false}
                contentContainerClassName="gap-4"
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => {
                      router.push({
                        pathname: "/create-edit-todo",
                        params: { taskId: item.issue_id },
                      });
                    }}
                  >
                    <TaskCard
                      completed
                      title={item.title}
                      assigneeName={item.assignee}
                      assigneeAvatar={item.assignee_profile_url}
                    />
                  </TouchableOpacity>
                )}
              />
            </ExpandableCard>
          )}
          {dueTasks.length > 0 && (
            <ExpandableCard
              title={
                <Text size="lg" className="color-typography-900">
                  {t("progressReport.overdueTasks")}{" "}
                  {dueTasks?.length && (
                    <Text size="lg" className="color-typography-500">
                      ({dueTasks.length})
                    </Text>
                  )}
                </Text>
              }
            >
              <FlatList
                data={dueTasks}
                keyExtractor={(item) =>
                  item.issue_id.toString() + item.title + item.assignee
                }
                contentContainerClassName="gap-4"
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => {
                      router.push({
                        pathname: "/create-edit-todo",
                        params: { taskId: item.issue_id },
                      });
                    }}
                  >
                    <TaskCard
                      title={item.title}
                      assigneeName={item.assignee}
                      assigneeAvatar={item.assignee_profile_url}
                    />
                  </TouchableOpacity>
                )}
              />
            </ExpandableCard>
          )}
          {createdTasks.length > 0 && (
            <ExpandableCard
              title={
                <Text size="lg" className="color-typography-900">
                  {t("progressReport.createdTasks")}{" "}
                  {createdTasks?.length && (
                    <Text size="lg" className="color-typography-500">
                      ({createdTasks.length})
                    </Text>
                  )}
                </Text>
              }
            >
              <FlatList
                data={createdTasks}
                keyExtractor={(item) =>
                  item.issue_id.toString() + item.title + item.assignee
                }
                contentContainerClassName="gap-4"
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => {
                      router.push({
                        pathname: "/create-edit-todo",
                        params: { taskId: item.issue_id },
                      });
                    }}
                  >
                    <TaskCard
                      completed={false}
                      title={item.title}
                      assigneeName={item.assignee}
                      assigneeAvatar={item.assignee_profile_url}
                    />
                  </TouchableOpacity>
                )}
              />
            </ExpandableCard>
          )}
        </ScrollView>
      </Container>
    </Box>
  );
};

export default ProgressReportScreen;
