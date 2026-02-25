import { fireEvent, render } from "@testing-library/react-native";
import React from "react";
import { RecoilRoot } from "recoil";

// Don't mock the atom - let Recoil handle it
/* eslint-disable import/order */
// Import component after mocks - mocks must be before imports in Jest
import TaskSuggestion from "../TaskSuggestion";

// Mock i18n before importing component
jest.mock("@/i18n", () => ({
  __esModule: true,
  default: {
    use: jest.fn(() => ({
      init: jest.fn(),
    })),
  },
  getDeviceLanguage: jest.fn(() => "en"),
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
  initReactI18next: {
    type: "languageDetector",
  },
}));

// Mock task API to avoid config-dependent initialization in tests
jest.mock("@/api/task", () => ({
  __esModule: true,
}));

// Mock dependencies
jest.mock("@/hooks/react-query/useGetJiraCustomField", () => ({
  useGetJiraCustomField: jest.fn(() => ({
    data: {
      externalAssigneeUserId: "assignee_field",
      externalReporterUserId: "reporter_field",
    },
  })),
}));

jest.mock("expo-router", () => ({
  router: {
    push: jest.fn(),
  },
}));

// Mock Sendbird UIKit
jest.mock("@sendbird/uikit-react-native", () => ({
  useSendbirdChat: jest.fn(() => ({
    currentUser: {
      userId: "user1",
    },
  })),
}));

// Mock uikit-utils
jest.mock("@/local_packages/uikit-utils/src", () => ({
  isMyMessage: jest.fn((message, userId) => {
    // Simple mock: return true if message has sender matching userId
    if (!message || !userId) return false;
    return message?.sender?.userId === userId;
  }),
}));

// Mock ReactionAddons
jest.mock("@/local_packages/uikit-react-native/src", () => ({
  ReactionAddons: {
    Message: jest.fn(() => null),
  },
}));

/* eslint-enable import/order */

// Mock components
jest.mock("../CustomCheckBox", () => {
  const { View } = require("react-native");
  return function MockCustomCheckBox({ active }: { active: boolean }) {
    return <View testID="custom-checkbox" />;
  };
});

jest.mock("../CustomImagePreviewModal", () => {
  const { View } = require("react-native");
  return function MockCustomImagePreviewModal() {
    return <View testID="custom-image-preview-modal" />;
  };
});

jest.mock("../ui/avatar", () => {
  const { View } = require("react-native");
  return {
    Avatar: ({ children }: { children: React.ReactNode }) => children,
    AvatarImage: ({ source }: { source: any }) => (
      <View testID="avatar-image" />
    ),
  };
});

jest.mock("../ui/box", () => {
  const { View } = require("react-native");
  return {
    Box: ({ children, ...props }: any) => (
      <View testID="box" {...props}>
        {children}
      </View>
    ),
  };
});

jest.mock("../ui/card", () => {
  const { View } = require("react-native");
  return {
    Card: ({ children, ...props }: any) => (
      <View testID="card" {...props}>
        {children}
      </View>
    ),
  };
});

jest.mock("../ui/hstack", () => {
  const { View } = require("react-native");
  return {
    HStack: ({ children, ...props }: any) => (
      <View testID="hstack" {...props}>
        {children}
      </View>
    ),
  };
});

jest.mock("../ui/icon", () => {
  const { View } = require("react-native");
  return {
    Icon: ({ as: Component, ...props }: any) => (
      <View testID="icon" {...props} />
    ),
  };
});

jest.mock("../ui/text", () => {
  const { Text } = require("react-native");
  return {
    Text: ({ children, ...props }: any) => (
      <Text testID="text" {...props}>
        {children}
      </Text>
    ),
  };
});

jest.mock("../ui/vstack", () => {
  const { View } = require("react-native");
  return {
    VStack: ({ children, ...props }: any) => (
      <View testID="vstack" {...props}>
        {children}
      </View>
    ),
  };
});

// Mock data
const mockUsers = [
  {
    id: "user1",
    userName: "John Doe",
    sendbirdUser: {
      user_id: "john",
      profile_url: "https://example.com/avatar1.jpg",
    },
  },
  {
    id: "user2",
    userName: "Jane Smith",
    sendbirdUser: {
      user_id: "jane",
      profile_url: "https://example.com/avatar2.jpg",
    },
  },
];

const mockSuggestion = {
  task: {
    summary: "Fix login bug",
    project: { id: "project123" },
    assignee_field: "external_assignee:user1",
    reporter_field: "external_reporter:user1",
    duedate: "2024-01-15",
  },
};

const defaultProps = {
  createTask: jest.fn(),
  dismiss: jest.fn(),
  navigateToTask: jest.fn(),
  suggestion: mockSuggestion,
  users: mockUsers,
  currentUser: "user1",
  messageText: "We need to fix the login bug",
};

// Helper function to render with RecoilRoot
const renderWithRecoil = (component: React.ReactElement) => {
  return render(<RecoilRoot>{component}</RecoilRoot>);
};

describe("TaskSuggestion Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Rendering", () => {
    it("should render task suggestion with message text", () => {
      const { getByText } = renderWithRecoil(
        <TaskSuggestion {...defaultProps} />,
      );

      expect(getByText("We need to fix the login bug")).toBeTruthy();
      expect(getByText("Fix login bug")).toBeTruthy();
      expect(getByText("task.createTask")).toBeTruthy();
    });

    it("should render task suggestion without message text", () => {
      const propsWithoutMessage = { ...defaultProps, messageText: undefined };
      const { getByText, queryByText } = renderWithRecoil(
        <TaskSuggestion {...propsWithoutMessage} />,
      );

      expect(queryByText("We need to fix the login bug")).toBeNull();
      expect(getByText("Fix login bug")).toBeTruthy();
      expect(getByText("task.createTask")).toBeTruthy();
    });

    it("should render assignee information when available", () => {
      const { getByText } = renderWithRecoil(
        <TaskSuggestion {...defaultProps} />,
      );

      expect(getByText("John Doe")).toBeTruthy();
    });

    it("should render due date when available", () => {
      const { getByText } = renderWithRecoil(
        <TaskSuggestion {...defaultProps} />,
      );

      expect(getByText("15/01/2024")).toBeTruthy();
    });

    it("should not render when reporter is not current user", () => {
      const propsWithDifferentUser = {
        ...defaultProps,
        currentUser: "user2",
      };
      const { queryByText } = renderWithRecoil(
        <TaskSuggestion {...propsWithDifferentUser} />,
      );

      expect(queryByText("Fix login bug")).toBeNull();
    });
  });

  describe("User Interactions", () => {
    it("should call createTask when create task button is pressed", async () => {
      // Mock createTask to resolve immediately
      const mockCreateTask = jest.fn().mockResolvedValue(null);
      const props = {
        ...defaultProps,
        createTask: mockCreateTask,
      };

      const { getByText } = renderWithRecoil(<TaskSuggestion {...props} />);

      const createButton = getByText("task.createTask");
      fireEvent.press(createButton);

      // Wait for async operation to complete
      await new Promise((resolve) => setTimeout(resolve, 100));

      // Should call createTask when button is pressed
      expect(mockCreateTask).toHaveBeenCalledWith(mockSuggestion.task);
    });

    it("should call dismiss when dismiss button is pressed", () => {
      const { getAllByTestId } = renderWithRecoil(
        <TaskSuggestion {...defaultProps} />,
      );

      const icons = getAllByTestId("icon");
      const dismissButton = icons[1]; // Second icon is the X button
      fireEvent.press(dismissButton);

      expect(defaultProps.dismiss).toHaveBeenCalled();
    });
  });

  describe("Task Data Handling", () => {
    it("should handle task without assignee", () => {
      const suggestionWithoutAssignee = {
        ...mockSuggestion,
        task: {
          ...mockSuggestion.task,
          assignee_field: undefined,
        },
      };

      const { queryByText } = renderWithRecoil(
        <TaskSuggestion
          {...defaultProps}
          suggestion={suggestionWithoutAssignee}
        />,
      );

      expect(queryByText("John Doe")).toBeNull();
    });

    it("should handle task without due date", () => {
      const suggestionWithoutDueDate = {
        ...mockSuggestion,
        task: {
          ...mockSuggestion.task,
          duedate: undefined,
        },
      };

      const { queryByText } = renderWithRecoil(
        <TaskSuggestion
          {...defaultProps}
          suggestion={suggestionWithoutDueDate}
        />,
      );

      expect(queryByText("15/01/2024")).toBeNull();
    });

    it("should handle empty suggestion", () => {
      const emptySuggestion = { task: {} };

      const { queryByText } = renderWithRecoil(
        <TaskSuggestion {...defaultProps} suggestion={emptySuggestion} />,
      );

      // Component returns null when reporter is not found (empty suggestion)
      expect(queryByText("task.createTask")).toBeNull();
    });
  });

  describe("Accessibility", () => {
    it("should render without errors", () => {
      expect(() =>
        renderWithRecoil(<TaskSuggestion {...defaultProps} />),
      ).not.toThrow();
    });

    it("should handle empty users array", () => {
      const propsWithEmptyUsers = { ...defaultProps, users: [] };

      expect(() =>
        renderWithRecoil(<TaskSuggestion {...propsWithEmptyUsers} />),
      ).not.toThrow();
    });
  });
});
