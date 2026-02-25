import type { Issue } from "@/api/task";
import Chips from "@/components/Chips";
import Container from "@/components/Container";
import CustomIcon from "@/components/CustomIcon/CustomIcon";
import Input from "@/components/Input";
import LoadingIndicator from "@/components/LoadingIndicator";
import RoundedTransparentButton from "@/components/RoundedTransparentButton";
import Task from "@/components/Task";
import TaskCompletionOverlay from "@/components/TaskCompletionOverlay";
import { Box } from "@/components/ui/box";
import { Divider } from "@/components/ui/divider";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { SearchIcon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { tailwindColors } from "@/constants/Colors";
import { JIRA_COMPLETION_IMAGE_NAME } from "@/constants/token";
import {
  DateRangeFilter,
  TaskStatusFilter,
  useTaskFilter,
} from "@/context/TaskFilterContext";
import useGetCurrentUser from "@/hooks/react-query/useGetCurrentUser";
import { useGetJiraCustomField } from "@/hooks/react-query/useGetJiraCustomField";
import { useGetTaskByJQL } from "@/hooks/react-query/useGetTaskByJQL";
import useTaskCompletionHelpers from "@/hooks/useTaskCompletionHelpers";
import { useTaskPermission } from "@/hooks/useTaskPermission";
import { projectState } from "@/recoil/projectState";
import { isFullScreenAtom } from "@/recoil/sharedState";
import { Ionicons } from "@expo/vector-icons";
import classNames from "classnames";
import { router, useRouter } from "expo-router";
import {
  Calendar,
  CircleStop,
  ClipboardPlus,
  Clock12,
} from "lucide-react-native";
import moment from "moment";
import { memo, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  ImageBackground,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TabBar, TabView } from "react-native-tab-view";
import { useRecoilState, useRecoilValue } from "recoil";
import PhotoAndVideosScreen from "../photo-videos";
import TaskFilterModal from "./components/TaskFilterModal";
import DrawingScreen from "./drawings";
import MediaScreen from "./media";

const DOCUMENTS = Array.from({ length: 10 }, (_item, index) => ({
  thumbnail: require("@/assets/images/mock/dummy-document.png"),
  id: index,
  name: "ABC.pdf",
  latestUpdate: "Added 2025.02.01",
}));

const AnimatedBox = Animated.createAnimatedComponent(Box);
const AnimatedImageBackground =
  Animated.createAnimatedComponent(ImageBackground);

const ProgressReportFloatingButton = () => {
  const { t } = useTranslation("project");
  const insets = useSafeAreaInsets();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const Overlay = () => (
    <Box style={[StyleSheet.absoluteFill, { zIndex: 8, flex: 1 }]}>
      <TouchableOpacity
        className="flex-1"
        onPress={() => {
          setIsModalOpen(false);
        }}
      >
        <Box />
      </TouchableOpacity>
    </Box>
  );

  return (
    <>
      <Box
        className="absolute bottom-0 left-0 right-0 flex justify-center items-center z-10"
        style={{ bottom: insets.bottom + 20 }}
      >
        {isModalOpen && (
          <VStack className=" border border-gray-200 w-1/2 items-center justify-end rounded-xl overflow-hidden py-2 px-4 bg-white shadow-lg mb-4">
            <TouchableOpacity
              className="w-full"
              onPress={() =>
                router.push({
                  pathname: "./info/progress-report",
                  params: {
                    title: t("progressReport.dailyReport"),
                    subtitle: moment().format("D MMMM, YYYY"),
                    from: moment().startOf("day").toISOString(),
                    to: moment().endOf("day").toISOString(),
                  },
                })
              }
            >
              <HStack className="gap-4 items-center py-3">
                <Clock12 size={18} color="orange" />
                <Text size="md" className="color-typography-700">
                  {t("progressReport.dailyReport")}
                </Text>
              </HStack>
            </TouchableOpacity>
            <TouchableOpacity
              className="w-full bg-white"
              onPress={() => {
                router.push({
                  pathname: "./info/progress-report",
                  params: {
                    title: t("progressReport.weeklyProgress"),
                    subtitle: `${moment()
                      .subtract(1, "week")
                      .format(
                        "D MMMM, YYYY",
                      )} - ${moment().format("D MMMM, YYYY")}`,
                    from: moment().subtract(1, "week").toISOString(),
                    to: moment().toISOString(),
                  },
                });
              }}
            >
              <HStack className="gap-4 items-center py-3">
                <CircleStop size={18} color="#2A7948" />
                <Text size="md" className="color-typography-700">
                  {t("progressReport.weeklyProgress")}
                </Text>
              </HStack>
            </TouchableOpacity>
            <TouchableOpacity
              className="w-full bg-white"
              onPress={() => {
                router.push({
                  pathname: "./info/progress-report",
                  params: {
                    title: t("progressReport.monthlyProgress"),
                    subtitle: `${moment()
                      .startOf("month")
                      .format("D MMMM, YYYY")} - ${moment()
                      .endOf("month")
                      .format("D MMMM, YYYY")}`,
                    from: moment().startOf("month").toISOString(),
                    to: moment().endOf("month").toISOString(),
                  },
                });
              }}
            >
              <HStack className="gap-4 items-center py-3">
                <Calendar size={18} color="#0B8DCD" />
                <Text size="md" className="color-typography-700">
                  {t("progressReport.monthlyProgress")}
                </Text>
              </HStack>
            </TouchableOpacity>
            {/* <TouchableOpacity className="w-full bg-white">
              <HStack className="gap-4 items-center py-3">
                <CalendarDays size={18} color="#525252" />
                <Text size="md" className="color-typography-700">
                  Custom range...
                </Text>
              </HStack>
            </TouchableOpacity> */}
          </VStack>
        )}
        <TouchableOpacity
          className="w-auto bg-info-500 left-0 px-4 py-2 rounded-full flex flex-row items-center gap-2"
          onPress={() => setIsModalOpen(!isModalOpen)}
        >
          <ClipboardPlus size={18} color="white" />
          <Text size="lg" className="color-white">
            {t("progressReport.createReport")}
          </Text>
        </TouchableOpacity>
      </Box>
      {isModalOpen && <Overlay />}
    </>
  );
};

const Header = memo(({ isFullScreen }: { isFullScreen: boolean }) => {
  const { t } = useTranslation("project");
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const project = useRecoilValue(projectState);

  if (isFullScreen) {
    return (
      <AnimatedBox
        className="bg-secondary-100 border-b border-b-gray-300"
        style={{ paddingTop: insets.top, paddingBottom: 23 }}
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
          <Heading size="lg" className="text-center color-typography-black">
            {project?.name}
          </Heading>
          <TouchableOpacity
            onPress={() =>
              router.push({
                pathname: "./info/details",
              })
            }
          >
            <Ionicons
              name="pencil"
              size={16}
              color={tailwindColors.typography[800]}
            />
          </TouchableOpacity>
        </Container>
      </AnimatedBox>
    );
  }

  return (
    <AnimatedImageBackground source={{ uri: project?.thumbnailUrl }}>
      <Box
        className="bg-[rgba(0,0,0,0.5)]"
        style={{ paddingTop: insets.top, paddingBottom: 23 }}
      >
        <HStack className="items-start pt-2 pb-4 relative mx-2 justify-between">
          <RoundedTransparentButton
            icon={
              <Ionicons name="chevron-back-outline" size={16} color="#FFFFFF" />
            }
            className="flex-row w-[unset] px-4"
            onPress={() => router.back()}
          >
            <Text size="md" className="color-white">
              {t("info.back")}
            </Text>
          </RoundedTransparentButton>
          <RoundedTransparentButton
            icon={<Ionicons name="pencil" size={16} color="#FFFFFF" />}
            onPress={() =>
              router.push({
                pathname: "./info/details",
              })
            }
          />
        </HStack>
        <Container as={VStack} className="px-6 gap-4">
          <Heading size="2xl" className="text-center color-white">
            {project?.name}
          </Heading>
          <Text size="lg" className="text-center text-typography-gray50">
            {project?.address}
          </Text>
        </Container>
      </Box>
    </AnimatedImageBackground>
  );
});

type SortBy = "duedate" | "created" | "updated";
type FilterBy = "all task" | "External Assignee" | "External Reporter";

const toJql = ({
  sortBy,
  filterBy,
  userId,
}: {
  sortBy: SortBy;
  filterBy: FilterBy;
  userId: string;
}) => {
  if (filterBy !== "all task") {
    return `AND "${filterBy}" ~ "${userId}" ORDER BY ${sortBy} DESC `;
  }

  return `ORDER BY ${sortBy} DESC`;
};

const InfoScreen = () => {
  const { t } = useTranslation("project");
  const [index, setIndex] = useState(0);
  const { data: user } = useGetCurrentUser();
  const layout = useWindowDimensions();
  const project = useRecoilValue(projectState);
  const { data: jiraCustomField } = useGetJiraCustomField(
    project?.jiraProjectId || "",
  );
  const [showFilterModal, setShowFilterModal] = useState(false);
  const { hasActiveFilters, taskFilterContext } = useTaskFilter();
  const TABS = [
    {
      key: "task",
      title: t("info.tabs.tasks"),
      icon: <CustomIcon name="circle-check-big" size={17} color="black" />,
    },
    {
      key: "keyplan",
      title: t("info.tabs.keyplan"),
      icon: <CustomIcon name="key-plan" size={17} color="black" />,
    },
    {
      key: "media",
      title: t("info.tabs.media"),
      icon: <Ionicons name="images-outline" size={17} color="black" />,
    },
  ];

  // const CHAT_CHIP_ITEMS = [
  //   { label: t("info.filters.all"), value: "all" },
  //   { label: t("info.filters.myTeam"), value: "my team" },
  //   { label: t("info.filters.collaborators"), value: "collaborators" },
  // ];

  // const SortByLabelMap: Record<SortBy, string> = {
  //   created: t("info.sort.creationDate"),
  //   duedate: t("info.sort.dueDate"),
  //   updated: t("info.sort.recentChange"),
  // };

  // const FilterLabelMap: Record<FilterBy, string> = {
  //   "all task": t("info.filterLabels.allTasks"),
  //   "External Assignee": t("info.filterLabels.myTasks"),
  //   "External Reporter": t("info.filterLabels.createdByMe"),
  // };

  // const canViewTask = (issue: Issue) =>
  //   isAdmin(auth0User!.role) ||
  //   isObserver(auth0User!.role) ||
  //   isSuperAdmin(auth0User!.role) ||
  //   (isStandardUser(auth0User!.role) &&
  //     issue.fields[jiraCustomField?.externalAssigneeUserId as string]?.includes(
  //       user?.user_uuid,
  //     )) ||
  //   issue.fields[jiraCustomField?.externalReporterUserId as string]?.includes(
  //     user?.user_uuid,
  //   );
  const [sortBy, _setSortBy] = useState<SortBy>("duedate");
  const [filterBy, _setFilterBy] = useState<FilterBy>("all task");
  const shouldFetchTasks = !!project?.jiraProjectId;
  const { data, isLoading, isFetching, refetch } = useGetTaskByJQL(
    project?.jiraProjectId
      ? `project=${project.jiraProjectId} ${toJql({
          sortBy,
          filterBy,
          userId: user?.user_uuid || "",
        })}`
      : "",
    shouldFetchTasks,
  );
  const refetchTasks = shouldFetchTasks ? refetch : undefined;
  const [taskQuery, setTaskQuery] = useState<string>("");
  const {
    uploadAttachmentMutation,
    transitionTaskMutation,
    isUploadingAttachment,
    isTransitioningTask,
    openImagePicker,
    image,
    focusedTask,
    setFocusedTask,
    resetState,
  } = useTaskCompletionHelpers();
  const [_isFilterOpened, setIsFilterOpened] = useState(false);
  const [isFullScreen, setIsFullScreen] = useRecoilState(isFullScreenAtom);
  const insets = useSafeAreaInsets();
  const { checkTaskPermission } = useTaskPermission();

  const filteredTasks = useMemo(() => {
    return [...(data?.issues || [])]
      .sort(
        ({ fields: { duedate } }, { fields: { duedate: nextItemDueDate } }) =>
          moment(duedate).isAfter(moment(nextItemDueDate), "date") ? -1 : 0,
      )
      .filter((issue) =>
        taskQuery ? issue.fields.summary.includes(taskQuery) : true,
      )
      .filter((issue) => checkTaskPermission(issue).hasPermission)
      .filter((issue) => {
        if (taskFilterContext.status === TaskStatusFilter.COMPLETED) {
          if (issue.fields.status.name !== "Done") return false;
        } else if (taskFilterContext.status === TaskStatusFilter.UNCOMPLETED) {
          if (issue.fields.status.name === "Done") return false;
        }
        if (taskFilterContext.assignees.length > 0) {
          const assigneeIds = taskFilterContext.assignees.map(
            (u) => u.user_uuid,
          );
          const issueAssignees =
            issue.fields[jiraCustomField?.externalAssigneeUserId as string] ||
            [];
          if (!assigneeIds.some((id) => issueAssignees.includes(id)))
            return false;
        }
        if (taskFilterContext.createdBy.length > 0) {
          const creatorIds = taskFilterContext.createdBy.map(
            (u) => u.user_uuid,
          );
          const issueCreators =
            issue.fields[jiraCustomField?.externalReporterUserId as string] ||
            [];
          if (!creatorIds.some((id) => issueCreators.includes(id))) {
            return false;
          }
        }
        if (taskFilterContext.taskCategories.length > 0) {
          const issueLabels = issue.fields.labels || [];
          if (
            !taskFilterContext.taskCategories.some((category) =>
              issueLabels.includes(category),
            )
          ) {
            return false;
          }
        }
        if (taskFilterContext.dueDate) {
          const dueDate = moment(issue.fields.duedate);
          if (taskFilterContext.dueDate === DateRangeFilter.THIS_WEEK) {
            const endOfWeek = moment().endOf("week").isoWeekday(7);
            if (!dueDate.isBetween(moment(), endOfWeek, "day", "[]")) {
              return false;
            }
          } else if (taskFilterContext.dueDate === DateRangeFilter.TODAY) {
            if (!dueDate.isSame(moment(), "day")) return false;
          } else if (taskFilterContext.dueDate === DateRangeFilter.OVERDUE) {
            if (!dueDate.isBefore(moment(), "day")) return false;
          }
        }
        if (taskFilterContext.creationDate) {
          const creationDate = moment(issue.fields.created);
          if (taskFilterContext.creationDate === DateRangeFilter.THIS_WEEK) {
            const sevenDaysAgo = moment().subtract(7, "days");
            if (!creationDate.isBetween(sevenDaysAgo, moment(), "day", "[]")) {
              return false;
            }
          } else if (taskFilterContext.creationDate === DateRangeFilter.TODAY) {
            if (!creationDate.isSame(moment(), "day")) return false;
          }
        }
        if (
          taskFilterContext.customDueDateStart ||
          taskFilterContext.customDueDateEnd
        ) {
          const dueDate = moment(issue.fields.duedate);
          if (
            taskFilterContext.customDueDateStart &&
            dueDate.isBefore(taskFilterContext.customDueDateStart, "day")
          ) {
            return false;
          }
          if (
            taskFilterContext.customDueDateEnd &&
            dueDate.isAfter(taskFilterContext.customDueDateEnd, "day")
          ) {
            return false;
          }
        }
        if (
          taskFilterContext.customCreationDateStart ||
          taskFilterContext.customCreationDateEnd
        ) {
          const createdDate = moment(issue.fields.created);
          if (
            taskFilterContext.customCreationDateStart &&
            createdDate.isBefore(
              taskFilterContext.customCreationDateStart,
              "day",
            )
          ) {
            return false;
          }
          if (
            taskFilterContext.customCreationDateEnd &&
            createdDate.isAfter(taskFilterContext.customCreationDateEnd, "day")
          ) {
            return false;
          }
        }
        return true;
      });
  }, [
    checkTaskPermission,
    data?.issues,
    jiraCustomField?.externalAssigneeUserId,
    jiraCustomField?.externalReporterUserId,
    taskFilterContext,
    taskQuery,
  ]);

  const taskGroupByDueDate = useMemo(
    () =>
      filteredTasks.reduce<{
        overdue: Issue[];
        today: Issue[];
        tomorrow: Issue[];
        thisWeek: Issue[];
        others: Issue[];
      }>(
        (taskGroup, issue) => {
          const today = moment();
          const tmr = moment().add(1, "day");
          const thisWeek = moment().endOf("week").isoWeekday(7);
          const dueDate = moment(issue.fields.duedate);

          if (dueDate.isBefore(today, "date")) {
            if (taskGroup.overdue.length < 5) {
              taskGroup.overdue.push(issue);
            }
            return taskGroup;
          }
          if (dueDate.isSame(today, "date")) {
            taskGroup.today.push(issue);
            return taskGroup;
          }
          if (dueDate.isSame(tmr, "date")) {
            taskGroup.tomorrow.push(issue);
            return taskGroup;
          }
          if (dueDate.isSameOrBefore(thisWeek, "date")) {
            taskGroup.thisWeek.push(issue);
            return taskGroup;
          }

          taskGroup.others.push(issue);
          return taskGroup;
        },
        {
          overdue: [],
          today: [],
          tomorrow: [],
          thisWeek: [],
          others: [],
        },
      ),
    [filteredTasks],
  );
  const renderScene = ({
    route,
    onPress,
  }: {
    route: { key: string };
    onPress: (route: any) => void;
  }) => {
    switch (route.key) {
      case "media":
        return <MediaScreen />;
      case "keyplan":
        return <PhotoAndVideosScreen />;
      case "task":
        return (
          <ScrollView
            key="2"
            className="pt-5"
            showsVerticalScrollIndicator={false}
            style={{ backgroundColor: "white" }}
            overScrollMode="never"
            bounces={false}
            onScroll={({
              nativeEvent: {
                contentOffset: { y: scrollY },
              },
            }) => {
              requestAnimationFrame(() => {
                setIsFullScreen(scrollY > 300);
              });
            }}
            refreshControl={
              <RefreshControl
                tintColor={tailwindColors.info[500]}
                colors={[tailwindColors.info[500]]}
                refreshing={isLoading}
                onRefresh={() => refetchTasks?.()}
              />
            }
          >
            <HStack className="mb-3 gap-4">
              <Input
                className="flex-1"
                placeholder={t("info.searchTasks")}
                size="lg"
                icon={SearchIcon}
                fieldProps={{
                  value: taskQuery,
                  onChangeText(text) {
                    setTaskQuery(text);
                  },
                }}
              />
              <Box className="items-center justify-center">
                <TouchableOpacity
                  className="p-2"
                  onPress={() => setShowFilterModal(true)}
                >
                  <CustomIcon
                    name={hasActiveFilters ? "filter-active" : "filter"}
                    size={20}
                    color={!hasActiveFilters && tailwindColors.typography[900]}
                  />
                </TouchableOpacity>
              </Box>
            </HStack>
            {/* Sort by dropdown - temporarily hidden
            <HStack className="w-full flex flex-row flex-wrap gap-4 mb-4">
              <PopoverInput
                className="flex-1"
                label={SortByLabelMap[sortBy]}
                options={[
                  {
                    label: t("info.sort.dueDate"),
                    value: "duedate",
                    onPress() {
                      setSortBy("duedate");
                    },
                  },
                  {
                    label: t("info.sort.creationDate"),
                    value: "created",
                    onPress() {
                      setSortBy("created");
                    },
                  },
                  {
                    label: t("info.sort.recentChange"),
                    value: "updated",
                    onPress() {
                      setSortBy("updated");
                    },
                  },
                ]}
              />
            </HStack>
            */}
            <Text className="color-typography-600 mb-3" size="md">
              {t("info.overdue")}
            </Text>
            <VStack className="gap-1">
              <Skeleton
                isLoaded={!isLoading && !isFetching}
                className="w-full h-[70] rounded-md"
              >
                {(taskGroupByDueDate?.overdue || []).map((value, index) => (
                  <Task
                    issue={value}
                    key={index}
                    overdue
                    onPress={() => {
                      router.push({
                        pathname: "/create-edit-todo",
                        params: { taskId: value.id },
                      });
                    }}
                    onLongPress={() => setFocusedTask(value)}
                  />
                ))}
              </Skeleton>
            </VStack>
            <Text className="color-typography-600 mb-3" size="md">
              {t("info.today")}
            </Text>
            <VStack className="gap-1">
              <Skeleton
                isLoaded={!isLoading && !isFetching}
                className="w-full h-[70] rounded-md"
              >
                {(taskGroupByDueDate?.today || []).map((value, index) => (
                  <Task
                    issue={value}
                    key={index}
                    onPress={() => {
                      router.push({
                        pathname: "/create-edit-todo",
                        params: { taskId: value.id },
                      });
                    }}
                    onLongPress={() => setFocusedTask(value)}
                  />
                ))}
              </Skeleton>
            </VStack>
            <Text className="color-typography-600 mb-3" size="md">
              {t("info.tomorrow")}
            </Text>
            <VStack className="gap-1">
              <Skeleton
                isLoaded={!isLoading && !isFetching}
                className="w-full h-[70] rounded-md"
              >
                {(taskGroupByDueDate?.tomorrow || []).map((value, index) => (
                  <Task
                    issue={value}
                    key={index}
                    onPress={() => {
                      router.push({
                        pathname: "/create-edit-todo",
                        params: { taskId: value.id },
                      });
                    }}
                    onLongPress={() => setFocusedTask(value)}
                  />
                ))}
              </Skeleton>
            </VStack>
            <Text className="color-typography-600 mb-3" size="md">
              {t("info.thisWeek")}
            </Text>
            <VStack className="gap-1">
              <Skeleton
                isLoaded={!isLoading && !isFetching}
                className="w-full h-[70] rounded-md"
              >
                {(taskGroupByDueDate?.thisWeek || []).map((value, index) => (
                  <Task
                    issue={value}
                    key={index}
                    onPress={() => {
                      router.push({
                        pathname: "/create-edit-todo",
                        params: { taskId: value.id },
                      });
                    }}
                    onLongPress={() => setFocusedTask(value)}
                  />
                ))}
              </Skeleton>
            </VStack>
            <Text className="color-typography-600 mb-3" size="md">
              {t("info.others")}
            </Text>
            <VStack className="gap-1">
              <Skeleton
                isLoaded={!isLoading && !isFetching}
                className="w-full h-[70] rounded-md"
              >
                {(taskGroupByDueDate?.others || []).map((value, index) => (
                  <Task
                    issue={value}
                    key={index}
                    onPress={() => {
                      router.push({
                        pathname: "/create-edit-todo",
                        params: { taskId: value.id },
                      });
                    }}
                    onLongPress={() => setFocusedTask(value)}
                  />
                ))}
              </Skeleton>
            </VStack>
            <Box className="h-[300]" />
          </ScrollView>
        );
      case "drawing":
        return <DrawingScreen />;
      case "documents":
        return (
          <ScrollView
            contentContainerClassName="bg-white"
            showsVerticalScrollIndicator={false}
            overScrollMode="never"
            bounces={false}
            onScroll={({
              nativeEvent: {
                contentOffset: { y: scrollY },
              },
            }) => {
              requestAnimationFrame(() => {
                setIsFullScreen(scrollY > 300);
              });
            }}
          >
            <VStack className="pt-5 flex-1 bg-white gap-6" key="3">
              <HStack className="w-full gap-4">
                <Input
                  className="flex-1"
                  placeholder={t("info.search")}
                  size="lg"
                  icon={SearchIcon}
                />
                <Box className="items-center justify-center">
                  <TouchableOpacity
                    className="bg-background-0 p-2 rounded-lg"
                    onPress={() => setIsFilterOpened(true)}
                  >
                    <Ionicons name="list-outline" size={24} />
                  </TouchableOpacity>
                </Box>
              </HStack>
              <Chips
                activeValue="all"
                onPress={() => {}}
                items={[
                  { label: t("info.filters.all"), value: "all" },
                  { label: "Plot 1 | B2", value: "PL1-B2" },
                  { label: "Plot 1 | B3", value: "PL1-B3" },
                ]}
              />
              <VStack className="gap-4">
                <HStack className="justify-between">
                  <Heading size="xl">{t("info.drawings")}</Heading>
                  <TouchableOpacity onPress={() => router.navigate("/media")}>
                    <Ionicons
                      name="arrow-forward-outline"
                      size={24}
                      color="black"
                    />
                  </TouchableOpacity>
                </HStack>
                <FlatList
                  horizontal
                  data={DOCUMENTS}
                  contentContainerClassName="gap-8"
                  renderItem={({ item }) => (
                    <TouchableOpacity>
                      <VStack>
                        <ImageBackground
                          source={item.thumbnail}
                          resizeMode="cover"
                          className="rounded-xl border border-gray-200 p-3 overflow-hidden"
                        >
                          <Box className="w-[100px] h-[180px]" />
                        </ImageBackground>
                        <Text size="lg" className="color-black">
                          {item.name}
                        </Text>
                        <Text size="md" className="color-background-50">
                          {item.latestUpdate}
                        </Text>
                      </VStack>
                    </TouchableOpacity>
                  )}
                  keyExtractor={(item) => `${item.id}`}
                />
                <Divider />
              </VStack>
              <VStack className="gap-4">
                <HStack className="justify-between">
                  <Heading size="xl">{t("info.drawings")}</Heading>
                  <TouchableOpacity onPress={() => router.navigate("/media")}>
                    <Ionicons
                      name="arrow-forward-outline"
                      size={24}
                      color="black"
                    />
                  </TouchableOpacity>
                </HStack>
                <FlatList
                  horizontal
                  data={DOCUMENTS}
                  contentContainerClassName="gap-8"
                  renderItem={({ item }) => (
                    <TouchableOpacity>
                      <VStack>
                        <ImageBackground
                          source={item.thumbnail}
                          resizeMode="cover"
                          className="rounded-xl border border-gray-200 p-3 overflow-hidden"
                        >
                          <Box className="w-[100px] h-[180px]" />
                        </ImageBackground>
                        <Text size="lg" className="color-black">
                          {item.name}
                        </Text>
                        <Text size="md" className="color-background-50">
                          {item.latestUpdate}
                        </Text>
                      </VStack>
                    </TouchableOpacity>
                  )}
                  keyExtractor={(item) => `${item.id}`}
                />
                <Divider />
              </VStack>
            </VStack>
          </ScrollView>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <Box className="flex-1">
        <StatusBar barStyle="light-content" />
        <Header isFullScreen={isFullScreen} />
        <Container
          as={Box}
          className="flex-1 bg-white"
          style={{ paddingBottom: insets.bottom }}
        >
          <TabView
            lazy
            swipeEnabled={false}
            navigationState={{ index, routes: TABS }}
            renderScene={({ route }) =>
              renderScene({
                route,
                onPress: (route) => {
                  router.navigate(route);
                },
              })
            }
            commonOptions={{
              icon: ({ route }) => route.icon,
              label: ({ route, focused }) => (
                <Text
                  size="md"
                  className={classNames(
                    "text-xl font-medium text-typography-800",
                    focused && "text-typography-black",
                  )}
                >
                  {route.title}
                </Text>
              ),
            }}
            onIndexChange={(index) => {
              setIndex(index);
            }}
            renderTabBar={(props: any) => (
              <TabBar
                {...props}
                onTabPress={(params) => {
                  const isPressTwice =
                    TABS.findIndex(({ key }) => key === params.route.key) ===
                    index;
                  if (isPressTwice) {
                    setIsFullScreen(!isFullScreen);
                  }
                }}
                indicatorStyle={{
                  borderBottomColor: "black",
                  borderBottomWidth: 1,
                }}
                indicatorContainerStyle={{
                  borderBottomColor: "#F2F2F2",
                  borderBottomWidth: 1,
                }}
                style={{ backgroundColor: "white" }}
                tabStyle={{
                  color: "black",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "row",
                  gap: 4,
                  width: "auto",
                  paddingHorizontal: 22,
                }}
                activeColor="black"
                inactiveColor="gray"
              />
            )}
            initialLayout={{ width: layout.width }}
          />
        </Container>
      </Box>
      {focusedTask && (
        <TaskCompletionOverlay
          task={focusedTask}
          image={image}
          onClose={() => {
            setFocusedTask(undefined);
          }}
          onPhotoPressed={() => {
            openImagePicker();
          }}
          onCompletePressed={async () => {
            if (image) {
              image.fileName = JIRA_COMPLETION_IMAGE_NAME;

              await uploadAttachmentMutation({
                file: image,
                issueId: focusedTask.id,
              });
            }

            await transitionTaskMutation({
              taskId: focusedTask.id,
            });

            resetState();

            router.push("/task-completed");
          }}
        />
      )}
      {(isUploadingAttachment || isTransitioningTask) && <LoadingIndicator />}
      {index === 0 && <ProgressReportFloatingButton />}
      <TaskFilterModal
        visible={showFilterModal}
        onClose={() => setShowFilterModal(false)}
      />
    </>
  );
};

export default InfoScreen;
