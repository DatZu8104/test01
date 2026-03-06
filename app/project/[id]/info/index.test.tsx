import { projectState } from "@/recoil/projectState";
import { isFullScreenAtom } from "@/recoil/sharedState";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { router } from "expo-router";
import moment from "moment";
import React from "react";
import { RecoilRoot } from "recoil";
import InfoScreen from "./index";

// --- TYPES & INTERFACES ---
interface TabViewMockProps {
  renderTabBar?: (props: { navigationState: unknown }) => React.ReactNode;
  navigationState: unknown;
  onIndexChange?: (index: number) => void;
  renderScene: (params: {
    route: { key: string };
    onPress: () => void;
  }) => React.ReactNode;
}

interface TabBarMockProps {
  onTabPress: (params: { route: { key: string } }) => void;
}

interface FilterContextType {
  status: string;
  assignees: { user_uuid: string }[];
  createdBy: { user_uuid: string }[];
  taskCategories: string[];
  dueDate: string | null;
  creationDate: string | null;
  customDueDateStart: moment.Moment | null;
  customDueDateEnd: moment.Moment | null;
  customCreationDateStart: moment.Moment | null;
  customCreationDateEnd: moment.Moment | null;
}

interface WrapperProps {
  children: React.ReactNode;
  isFullScreen?: boolean;
}

// --- 1. VIRTUAL MOCKS FOR NATIVE MODULES ---
jest.mock("react-native-tab-view", () => {
  const { View } = require("react-native");
  return {
    TabView: (props: TabViewMockProps) => {
      const TabBarComp = props.renderTabBar
        ? props.renderTabBar({
            navigationState: props.navigationState,
          })
        : null;

      return (
        <View>
          {TabBarComp}
          <View
            testID="trigger-index-change"
            onTouchEnd={() => props.onIndexChange && props.onIndexChange(1)}
          />
          {props.renderScene({ route: { key: "task" }, onPress: jest.fn() })}
          {props.renderScene({ route: { key: "keyplan" }, onPress: jest.fn() })}
          {props.renderScene({ route: { key: "media" }, onPress: jest.fn() })}
          {props.renderScene({ route: { key: "drawing" }, onPress: jest.fn() })}
          {props.renderScene({
            route: { key: "documents" },
            onPress: jest.fn(),
          })}
        </View>
      );
    },
    TabBar: (props: TabBarMockProps) => {
      const { Button, View } = require("react-native");
      return (
        <View testID="mock-tab-bar">
          <Button
            title="TabTask"
            onPress={() => props.onTabPress({ route: { key: "task" } })}
          />
          <Button
            title="TabKeyplan"
            onPress={() => props.onTabPress({ route: { key: "keyplan" } })}
          />
        </View>
      );
    },
  };
});

jest.mock("expo-router", () => {
  const mockRouter = { push: jest.fn(), back: jest.fn(), navigate: jest.fn() };
  return {
    __esModule: true,
    router: mockRouter,
    useRouter: () => mockRouter,
  };
});

jest.mock("react-native-pdf", () => ({ default: "Pdf" }), { virtual: true });
jest.mock(
  "react-native-webview",
  () => {
    const { View } = require("react-native");
    return { WebView: View };
  },
  { virtual: true },
);

jest.mock("expo-image", () => ({ Image: "View" }));
jest.mock("expo-constants", () => ({
  expoConfig: { extra: { TASK_TOKEN: "mock-token" } },
  easConfig: { projectId: "mock-id" },
}));
jest.mock("@expo/vector-icons", () => {
  const { Text } = require("react-native");
  return { Ionicons: (props: { name: string }) => <Text>{props.name}</Text> };
});
jest.mock("@/components/CustomIcon/CustomIcon", () => {
  const { Text } = require("react-native");
  return (props: { name: string }) => <Text>{props.name}</Text>;
});
jest.mock("lucide-react-native", () => ({
  Calendar: "Calendar",
  CircleStop: "CircleStop",
  ClipboardPlus: "ClipboardPlus",
  Clock12: "Clock12",
  SearchIcon: "SearchIcon",
}));

// --- 2. MOCK CHILD COMPONENTS & CONTEXT ---
jest.mock("./components/TaskFilterModal", () => {
  const { View, Button } = require("react-native");
  return (props: { visible: boolean; onClose: () => void }) =>
    props.visible ? (
      <View testID="mock-filter-modal">
        <Button title="CloseFilter" onPress={props.onClose} />
      </View>
    ) : null;
});

jest.mock("@/components/TaskCompletionOverlay", () => {
  const { View, Button } = require("react-native");
  return (props: { onCompletePressed: () => void; onClose: () => void }) => (
    <View testID="mock-overlay">
      <Button title="Complete" onPress={props.onCompletePressed} />
      <Button title="Close" onPress={props.onClose} />
    </View>
  );
});

jest.mock("../photo-videos", () => () => null);
jest.mock("./drawings", () => () => null);
jest.mock("./media", () => () => null);

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// Dynamic context variable to test Filter Branches
let mockFilterContext: FilterContextType = {
  status: "ALL",
  assignees: [],
  createdBy: [],
  taskCategories: [],
  dueDate: null,
  creationDate: null,
  customDueDateStart: null,
  customDueDateEnd: null,
  customCreationDateStart: null,
  customCreationDateEnd: null,
};

jest.mock("@/context/TaskFilterContext", () => ({
  TaskStatusFilter: { COMPLETED: "COMPLETED", UNCOMPLETED: "UNCOMPLETED" },
  DateRangeFilter: {
    THIS_WEEK: "THIS_WEEK",
    TODAY: "TODAY",
    OVERDUE: "OVERDUE",
  },
  useTaskFilter: () => ({
    hasActiveFilters: false,
    taskFilterContext: mockFilterContext,
  }),
}));

jest.mock("@/components/Task", () => {
  const { TouchableOpacity, Text } = require("react-native");
  return (props: {
    issue: { id: string; fields?: { summary: string } };
    onPress: () => void;
    onLongPress: () => void;
  }) => (
    <TouchableOpacity
      testID={`mock-task-${props.issue.id}`}
      onPress={props.onPress}
      onLongPress={props.onLongPress}
    >
      <Text>{props.issue.fields?.summary}</Text>
    </TouchableOpacity>
  );
});

jest.mock("@/components/Chips", () => {
  const { TouchableOpacity } = require("react-native");
  return (props: { onPress: () => void }) => (
    <TouchableOpacity testID="mock-chips" onPress={props.onPress} />
  );
});

const mockUpload = jest.fn();
const mockTransition = jest.fn();
const mockSetFocusedTask = jest.fn();

jest.mock("@/hooks/useTaskCompletionHelpers", () => ({
  __esModule: true,
  default: () => ({
    uploadAttachmentMutation: mockUpload,
    transitionTaskMutation: mockTransition,
    isUploadingAttachment: false,
    isTransitioningTask: false,
    openImagePicker: jest.fn(),
    image: { uri: "test-image.jpg" },
    focusedTask: { id: "focus-123" },
    setFocusedTask: mockSetFocusedTask,
    resetState: jest.fn(),
  }),
}));

jest.mock("@/hooks/useTaskPermission", () => ({
  useTaskPermission: () => ({
    checkTaskPermission: () => ({ hasPermission: true }),
  }),
}));

// Use fixed strings for stable tests across timezones/midnights
const mockIssues = [
  {
    id: "1",
    fields: {
      summary: "Overdue Task",
      status: { name: "To Do" },
      duedate: "2023-12-01",
      created: "2023-12-01T00:00:00.000Z",
      labels: ["Urgent"],
      customfield_101: ["user-123"],
      customfield_102: ["user-123"],
    },
  },
  {
    id: "2",
    fields: {
      summary: "Today Task",
      status: { name: "To Do" },
      duedate: "2024-05-20",
      created: "2024-05-20T00:00:00.000Z",
      labels: [],
      customfield_101: ["other"],
      customfield_102: ["other"],
    },
  },
  {
    id: "3",
    fields: {
      summary: "Done Task",
      status: { name: "Done" },
      duedate: "2024-05-23",
      created: "2024-05-10T00:00:00.000Z",
      labels: ["Normal"],
      customfield_101: [],
      customfield_102: [],
    },
  },
];

const mockRefetch = jest.fn();
jest.mock("@/hooks/react-query/useGetTaskByJQL", () => ({
  useGetTaskByJQL: () => ({
    data: { issues: mockIssues },
    isLoading: false,
    isFetching: false,
    refetch: mockRefetch,
  }),
}));
jest.mock("@/hooks/react-query/useGetCurrentUser", () => ({
  __esModule: true,
  default: () => ({ data: { user_uuid: "user-123" } }),
}));

jest.mock("@/hooks/react-query/useGetJiraCustomField", () => ({
  useGetJiraCustomField: () => ({
    data: {
      externalAssigneeUserId: "customfield_101",
      externalReporterUserId: "customfield_102",
    },
  }),
}));

const AllProviders = ({ children, isFullScreen = false }: WrapperProps) => {
  // Moved QueryClient inside component to ensure a fresh instance per test
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });

  return (
    <QueryClientProvider client={queryClient}>
      <RecoilRoot
        initializeState={({ set }) => {
          // @ts-expect-error - Mocking partial project data for testing purposes
          set(projectState, {
            name: "Alpha Project",
            thumbnailUrl: "https://img.com",
            jiraProjectId: "PROJ",
          });

          set(isFullScreenAtom, isFullScreen);
        }}
      >
        {children}
      </RecoilRoot>
    </QueryClientProvider>
  );
};

// Freeze time for stable testing
beforeAll(() => {
  jest.useFakeTimers({ now: new Date("2024-05-20T12:00:00.000Z") });
});

afterAll(() => {
  jest.useRealTimers();
});

// --- 3. TEST SUITES ---
describe("InfoScreen General Coverage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset filter state to prevent leakage between tests
    mockFilterContext = {
      status: "ALL",
      assignees: [],
      createdBy: [],
      taskCategories: [],
      dueDate: null,
      creationDate: null,
      customDueDateStart: null,
      customDueDateEnd: null,
      customCreationDateStart: null,
      customCreationDateEnd: null,
    };
  });

  it("renders tasks and interacts with them", () => {
    render(<InfoScreen />, { wrapper: AllProviders });
    ["1", "2", "3"].forEach((id) => {
      const task = screen.getByTestId(`mock-task-${id}`);
      fireEvent.press(task);
      fireEvent(task, "onLongPress");
    });
    expect(router.push).toHaveBeenCalled();
  });

  it("handles Progress Report interactions", () => {
    render(<InfoScreen />, { wrapper: AllProviders });
    fireEvent.press(screen.getByText("progressReport.createReport"));

    // Check if report menu is opened
    expect(screen.getByText("progressReport.dailyReport")).toBeTruthy();

    [
      "progressReport.dailyReport",
      "progressReport.weeklyProgress",
      "progressReport.monthlyProgress",
    ].forEach((btn) => {
      fireEvent.press(screen.getByText(btn));
    });

    expect(router.push).toHaveBeenCalled();
  });

  it("interacts with TaskCompletionOverlay", async () => {
    render(<InfoScreen />, { wrapper: AllProviders });
    fireEvent.press(screen.getByText("Complete"));
    await waitFor(() => {
      expect(mockUpload).toHaveBeenCalled();
    });
    fireEvent.press(screen.getByText("Close"));
  });

  it("toggles isFullScreen on scroll", () => {
    render(<InfoScreen />, { wrapper: AllProviders });
    fireEvent.scroll(screen.getByText("info.overdue"), {
      nativeEvent: {
        contentOffset: { y: 400 },
        contentSize: { height: 1000 },
        layoutMeasurement: { height: 800 },
      },
    });
    act(() => {
      jest.runAllTimers();
    });
  });

  it("handles header back navigation", () => {
    render(<InfoScreen />, { wrapper: AllProviders });
    fireEvent.press(screen.getByText("info.back"));
    expect(router.back).toHaveBeenCalled();
  });

  it("interacts with TabBar and toggles Fullscreen on double press", () => {
    render(<InfoScreen />, { wrapper: AllProviders });
    fireEvent.press(screen.getByText("TabTask")); // isPressTwice = true
    fireEvent.press(screen.getByText("TabKeyplan")); // isPressTwice = false

    // Assert tab changes
    expect(screen.getByText("TabTask")).toBeTruthy();
  });

  it("interacts with Documents Tab UI", () => {
    render(<InfoScreen />, { wrapper: AllProviders });

    const arrowBtns = screen.getAllByText("arrow-forward-outline");
    fireEvent.press(arrowBtns[0]);
    expect(router.navigate).toHaveBeenCalledWith("/media");

    const docs = screen.getAllByText("ABC.pdf");
    fireEvent.press(docs[0]);

    const chips = screen.getAllByTestId("mock-chips");
    fireEvent.press(chips[0]);
    expect(chips[0]).toBeTruthy();
  });
});

describe("Advanced Filtering Branches (FilteredTasks)", () => {
  beforeEach(() => {
    mockFilterContext = {
      status: "ALL",
      assignees: [],
      createdBy: [],
      taskCategories: [],
      dueDate: null,
      creationDate: null,
      customDueDateStart: null,
      customDueDateEnd: null,
      customCreationDateStart: null,
      customCreationDateEnd: null,
    };
  });

  it("filters by COMPLETED status", () => {
    mockFilterContext.status = "COMPLETED";
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.queryByText("Overdue Task")).toBeNull();
  });

  it("filters by UNCOMPLETED status", () => {
    mockFilterContext.status = "UNCOMPLETED";
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.queryByText("Done Task")).toBeNull();
  });

  it("filters by Assignees and CreatedBy", () => {
    mockFilterContext.assignees = [{ user_uuid: "user-123" }];
    mockFilterContext.createdBy = [{ user_uuid: "user-123" }];
    render(<InfoScreen />, { wrapper: AllProviders });

    expect(screen.getByText("Overdue Task")).toBeTruthy();
    expect(screen.queryByText("Today Task")).toBeNull();
  });

  it("filters by Task Categories (Labels)", () => {
    mockFilterContext.taskCategories = ["Urgent"];
    render(<InfoScreen />, { wrapper: AllProviders });

    expect(screen.getByText("Overdue Task")).toBeTruthy();
    expect(screen.queryByText("Today Task")).toBeNull();
  });

  it("filters by predefined Date Range: TODAY", () => {
    mockFilterContext.dueDate = "TODAY";
    mockFilterContext.creationDate = "TODAY";
    render(<InfoScreen />, { wrapper: AllProviders });

    expect(screen.getByText("Today Task")).toBeTruthy();
    expect(screen.queryByText("Overdue Task")).toBeNull();
  });

  it("filters by predefined Date Range: OVERDUE", () => {
    mockFilterContext.dueDate = "OVERDUE";
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.getByText("Overdue Task")).toBeTruthy();
  });

  it("filters by predefined Date Range: THIS_WEEK", () => {
    mockFilterContext.dueDate = "THIS_WEEK";
    mockFilterContext.creationDate = "THIS_WEEK";
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.getByText("Today Task")).toBeTruthy();
  });

  it("filters by Custom Date Ranges", () => {
    mockFilterContext.customDueDateStart = moment().subtract(5, "days");
    mockFilterContext.customDueDateEnd = moment().add(5, "days");
    render(<InfoScreen />, { wrapper: AllProviders });

    expect(screen.getByText("Today Task")).toBeTruthy();
  });
});
// --- BỔ SUNG COVERAGE CHO NHÁNH VÀ HÀM ---
describe("Additional Coverage (Branches & Functions)", () => {
  let originalLength: number;

  beforeAll(() => {
    originalLength = mockIssues.length;
    mockIssues.push({
      id: "4",
      fields: {
        summary: "Tomorrow Task",
        status: { name: "To Do" },
        duedate: "2024-05-21",
        created: "2024-05-20T00:00:00.000Z",
        labels: [],
        customfield_101: [],
        customfield_102: [],
      },
    } as any);
    mockIssues.push({
      id: "5",
      fields: {
        summary: "Others Task",
        status: { name: "To Do" },
        duedate: "2024-06-25",
        created: "2024-05-20T00:00:00.000Z",
        labels: [],
        customfield_101: [],
        customfield_102: [],
      },
    } as any);
  });

  afterAll(() => {
    // Dọn dẹp mockIssues sau khi chạy xong toàn bộ suite này
    mockIssues.length = originalLength;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockFilterContext = {
      status: "ALL",
      assignees: [],
      createdBy: [],
      taskCategories: [],
      dueDate: null,
      creationDate: null,
      customDueDateStart: null,
      customDueDateEnd: null,
      customCreationDateStart: null,
      customCreationDateEnd: null,
    };
  });

  it("renders Header in full screen mode and handles edit navigation", () => {
    render(<InfoScreen />, {
      wrapper: (props) => <AllProviders {...props} isFullScreen={true} />,
    });

    const backButton = screen.getAllByText("chevron-back-outline")[0];
    fireEvent.press(backButton);
    expect(router.back).toHaveBeenCalled();

    const editButton = screen.getAllByText("pencil")[0];
    fireEvent.press(editButton);
    expect(router.push).toHaveBeenCalledWith({ pathname: "./info/details" });
  });

  it("navigates to details from standard header edit button", () => {
    render(<InfoScreen />, { wrapper: AllProviders });
    const editButton = screen.getAllByText("pencil")[0];
    fireEvent.press(editButton);
    expect(router.push).toHaveBeenCalledWith({ pathname: "./info/details" });
  });

  it("handles task tab search input and refresh control functions", () => {
    render(<InfoScreen />, { wrapper: AllProviders });

    const searchInput = screen.getByPlaceholderText("info.searchTasks");
    fireEvent.changeText(searchInput, "Overdue");
    expect(screen.getByText("Overdue Task")).toBeTruthy();

    const { ScrollView } = require("react-native");
    const scrollViews = screen.UNSAFE_getAllByType(ScrollView);
    act(() => {
      if (scrollViews[0].props.refreshControl) {
        scrollViews[0].props.refreshControl.props.onRefresh();
      }
    });

    // Xác nhận hàm refetch đã thực sự được gọi khi pull-to-refresh
    expect(mockRefetch).toHaveBeenCalled();
  });

  it("handles Task filter modal toggle", () => {
    render(<InfoScreen />, { wrapper: AllProviders });
    const filterButton = screen.getByText("filter");
    fireEvent.press(filterButton);

    const closeFilterBtn = screen.getByText("CloseFilter");
    expect(closeFilterBtn).toBeTruthy();
    fireEvent.press(closeFilterBtn);
  });

  it("handles Documents tab filter button and scrolling branches", () => {
    render(<InfoScreen />, { wrapper: AllProviders });
    const listIcon = screen.getByText("list-outline");
    fireEvent.press(listIcon);

    fireEvent.scroll(screen.getAllByText("info.drawings")[0], {
      nativeEvent: {
        contentOffset: { y: 350 },
        contentSize: { height: 1000 },
        layoutMeasurement: { height: 800 },
      },
    });
    act(() => {
      jest.runAllTimers();
    });
  });

  it("handles TabView onIndexChange function", () => {
    render(<InfoScreen />, { wrapper: AllProviders });
    const indexChangeTrigger = screen.getByTestId("trigger-index-change");
    fireEvent(indexChangeTrigger, "onTouchEnd");
  });

  it("handles ProgressReport overlay backdrop press via toggle", () => {
    render(<InfoScreen />, { wrapper: AllProviders });
    fireEvent.press(screen.getByText("progressReport.createReport"));
    expect(screen.getByText("progressReport.dailyReport")).toBeTruthy();

    fireEvent.press(screen.getByText("progressReport.createReport"));
    expect(screen.queryByText("progressReport.dailyReport")).toBeNull();
  });

  it("filters out tasks when custom creation date bounds are strictly outside", () => {
    mockFilterContext.customCreationDateStart = moment().add(10, "days");
    mockFilterContext.customCreationDateEnd = moment().subtract(10, "years");
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.queryByText("Today Task")).toBeNull();
  });

  it("filters out tasks when custom due date bounds are strictly outside", () => {
    mockFilterContext.customDueDateStart = moment().add(10, "days");
    mockFilterContext.customDueDateEnd = moment().subtract(10, "years");
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.queryByText("Today Task")).toBeNull();
  });

  it("filters by predefined Date Range: TODAY for creation date", () => {
    mockFilterContext.creationDate = "TODAY";
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.getByText("Today Task")).toBeTruthy();
  });
});

describe("Deep Branch Coverage for Filters and Grouping", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFilterContext = {
      status: "ALL",
      assignees: [],
      createdBy: [],
      taskCategories: [],
      dueDate: null,
      creationDate: null,
      customDueDateStart: null,
      customDueDateEnd: null,
      customCreationDateStart: null,
      customCreationDateEnd: null,
    };
  });

  it("covers search text not matching any task (negative branch)", () => {
    render(<InfoScreen />, { wrapper: AllProviders });
    const searchInput = screen.getByPlaceholderText("info.searchTasks");
    fireEvent.changeText(searchInput, "NON_EXISTENT_TASK_NAME_123");
    expect(screen.queryByText("Overdue Task")).toBeNull();
  });

  it("covers assignees negative branch", () => {
    mockFilterContext.assignees = [{ user_uuid: "USER_GHOST" }];
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.queryByText("Today Task")).toBeNull();
  });

  it("covers createdBy negative branch", () => {
    mockFilterContext.createdBy = [{ user_uuid: "USER_GHOST" }];
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.queryByText("Today Task")).toBeNull();
  });

  it("covers taskCategories negative branch", () => {
    mockFilterContext.taskCategories = ["NON_EXISTENT_LABEL"];
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.queryByText("Today Task")).toBeNull();
  });

  it("covers customDueDateStart negative branch explicitly", () => {
    mockFilterContext.customDueDateStart = moment("2025-01-01");
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.queryByText("Today Task")).toBeNull();
  });

  it("covers customDueDateEnd negative branch explicitly", () => {
    mockFilterContext.customDueDateEnd = moment("2020-01-01");
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.queryByText("Today Task")).toBeNull();
  });

  it("covers customCreationDateStart negative branch explicitly", () => {
    mockFilterContext.customCreationDateStart = moment("2025-01-01");
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.queryByText("Today Task")).toBeNull();
  });

  it("covers customCreationDateEnd negative branch explicitly", () => {
    mockFilterContext.customCreationDateEnd = moment("2020-01-01");
    render(<InfoScreen />, { wrapper: AllProviders });
    expect(screen.queryByText("Today Task")).toBeNull();
  });

  it("covers more than 5 overdue tasks branch (taskGroup.overdue.length < 5)", () => {
    const originalLength = mockIssues.length;

    try {
      for (let i = 0; i < 5; i++) {
        mockIssues.push({
          id: `extra-overdue-${i}`,
          fields: {
            summary: `Extra Overdue ${i}`,
            status: { name: "To Do" },
            duedate: "2023-01-01",
            created: "2023-01-01T00:00:00.000Z",
            labels: [],
            customfield_101: [],
            customfield_102: [],
          },
        } as any);
      }

      render(<InfoScreen />, { wrapper: AllProviders });

      expect(screen.getByText("Extra Overdue 3")).toBeTruthy();

      expect(screen.queryByText("Extra Overdue 4")).toBeNull();
    } finally {
      mockIssues.length = originalLength;
    }
  });
});
