import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import React from "react";

import { getTaskById } from "@/api/task";
import TaskFormBottomSheet from "./index";

// Mock dependencies
jest.mock("@/api/task", () => ({
  getTaskById: jest.fn(),
}));

jest.mock("@/app/create-edit-todo", () => {
  const { View, Text } = require("react-native");
  return {
    CreateTodo: ({ taskId, hideHeader, onClose }: any) => (
      <View testID="create-todo">
        <Text testID="create-todo-task-id">{taskId}</Text>
        <Text testID="create-todo-hide-header">
          {hideHeader ? "hidden" : "visible"}
        </Text>
        {onClose && (
          <Text testID="create-todo-on-close" onPress={onClose}>
            Close
          </Text>
        )}
      </View>
    ),
  };
});

jest.mock("@/components/LoadingIndicator", () => {
  const { View, Text } = require("react-native");
  return function MockLoadingIndicator({ mode, overlay }: any) {
    return (
      <View testID="loading-indicator">
        <Text>
          Loading... ({mode}, {overlay ? "overlay" : "no-overlay"})
        </Text>
      </View>
    );
  };
});

jest.mock("@/components/svg/CircleCheck", () => {
  const { View, Text } = require("react-native");
  return function MockCircleCheckSVG({ size, color }: any) {
    return (
      <View testID="circle-check-svg">
        <Text testID="circle-check-size">{size}</Text>
        <Text testID="circle-check-color">{color}</Text>
      </View>
    );
  };
});

jest.mock("@expo/vector-icons", () => ({
  EvilIcons: ({ name, size, color }: any) => {
    const { View, Text } = require("react-native");
    return (
      <View testID={`evil-icon-${name}`}>
        <Text>{name}</Text>
        <Text>{size}</Text>
        <Text>{color}</Text>
      </View>
    );
  },
}));

jest.mock("@/components/ui/box", () => {
  const { View } = require("react-native");
  return {
    Box: ({ children, ...props }: any) => (
      <View testID="box" {...props}>
        {children}
      </View>
    ),
  };
});

jest.mock("@/components/ui/hstack", () => {
  const { View } = require("react-native");
  return {
    HStack: ({ children, ...props }: any) => (
      <View testID="hstack" {...props}>
        {children}
      </View>
    ),
  };
});

jest.mock("@/components/ui/text", () => {
  const { Text } = require("react-native");
  return {
    Text: ({ children, ...props }: any) => (
      <Text testID="text" {...props}>
        {children}
      </Text>
    ),
  };
});

jest.mock("@gorhom/bottom-sheet", () => {
  const { View } = require("react-native");
  return {
    BottomSheetScrollView: ({ children }: any) => (
      <View testID="bottom-sheet-scroll-view">{children}</View>
    ),
  };
});

const mockGetTaskById = getTaskById as jest.MockedFunction<typeof getTaskById>;

// Helper function to create a wrapper with QueryClient
const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
  Wrapper.displayName = "TestWrapper";
  return Wrapper;
};

describe("TaskFormBottomSheet", () => {
  const mockTask = {
    id: "task-123",
    fields: {
      summary: "Test Task Title",
    },
  };

  const mockOnClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should render component with task data", async () => {
    mockGetTaskById.mockResolvedValue(mockTask as any);

    const { getByText, getByTestId } = render(
      <TaskFormBottomSheet taskId="task-123" onClose={mockOnClose} />,
      {
        wrapper: createWrapper(),
      },
    );

    await waitFor(() => {
      expect(getByText("Test Task Title")).toBeTruthy();
    });

    expect(getByTestId("circle-check-svg")).toBeTruthy();
    expect(getByTestId("create-todo")).toBeTruthy();
  });

  it("should display loading indicator when loading", async () => {
    mockGetTaskById.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(mockTask as any), 100);
        }),
    );

    const { getByTestId, queryByTestId } = render(
      <TaskFormBottomSheet taskId="task-123" onClose={mockOnClose} />,
      {
        wrapper: createWrapper(),
      },
    );

    // Loading indicator should be visible initially
    expect(getByTestId("loading-indicator")).toBeTruthy();

    // Wait for data to load
    await waitFor(() => {
      expect(queryByTestId("loading-indicator")).toBeNull();
    });
  });

  it("should display task title when task is loaded", async () => {
    mockGetTaskById.mockResolvedValue(mockTask as any);

    const { getByText } = render(
      <TaskFormBottomSheet taskId="task-123" onClose={mockOnClose} />,
      {
        wrapper: createWrapper(),
      },
    );

    await waitFor(() => {
      expect(getByText("Test Task Title")).toBeTruthy();
    });
  });

  it("should display empty string when task has no summary", async () => {
    const taskWithoutSummary = {
      id: "task-123",
      fields: {},
    };
    mockGetTaskById.mockResolvedValue(taskWithoutSummary as any);

    const { queryByText } = render(
      <TaskFormBottomSheet taskId="task-123" onClose={mockOnClose} />,
      {
        wrapper: createWrapper(),
      },
    );

    await waitFor(() => {
      const textComponent = queryByText("Test Task Title");
      expect(textComponent).toBeNull();
    });
  });

  it("should call onClose when close button is pressed", async () => {
    mockGetTaskById.mockResolvedValue(mockTask as any);

    const { getByTestId } = render(
      <TaskFormBottomSheet taskId="task-123" onClose={mockOnClose} />,
      {
        wrapper: createWrapper(),
      },
    );

    await waitFor(() => {
      expect(getByTestId("create-todo")).toBeTruthy();
    });

    // Find close button (TouchableOpacity with onPress)
    const closeButton = getByTestId("close-button");
    fireEvent.press(closeButton);

    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it("should render CreateTodo component with correct props", async () => {
    mockGetTaskById.mockResolvedValue(mockTask as any);

    const { getByTestId } = render(
      <TaskFormBottomSheet taskId="task-123" onClose={mockOnClose} />,
      {
        wrapper: createWrapper(),
      },
    );

    await waitFor(() => {
      expect(getByTestId("create-todo")).toBeTruthy();
    });

    expect(getByTestId("create-todo-task-id")).toHaveTextContent("task-123");
    expect(getByTestId("create-todo-hide-header")).toHaveTextContent("hidden");
  });

  it("should pass taskId to getTaskById", async () => {
    mockGetTaskById.mockResolvedValue(mockTask as any);

    render(<TaskFormBottomSheet taskId="task-123" onClose={mockOnClose} />, {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(mockGetTaskById).toHaveBeenCalledWith("task-123");
    });
  });

  it("should render CircleCheckSVG with correct props", async () => {
    mockGetTaskById.mockResolvedValue(mockTask as any);

    const { getByTestId } = render(
      <TaskFormBottomSheet taskId="task-123" onClose={mockOnClose} />,
      {
        wrapper: createWrapper(),
      },
    );

    await waitFor(() => {
      expect(getByTestId("circle-check-svg")).toBeTruthy();
    });

    expect(getByTestId("circle-check-size")).toHaveTextContent("20");
    expect(getByTestId("circle-check-color")).toHaveTextContent("#404040");
  });

  it("should handle API error gracefully", async () => {
    const error = new Error("API Error");
    mockGetTaskById.mockRejectedValue(error);

    const { queryByText } = render(
      <TaskFormBottomSheet taskId="task-123" onClose={mockOnClose} />,
      {
        wrapper: createWrapper(),
      },
    );

    // Component should still render even with error
    await waitFor(() => {
      expect(queryByText("Test Task Title")).toBeNull();
    });
  });
});
