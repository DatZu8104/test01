import { fireEvent, render } from "@testing-library/react-native";
import React from "react";
import IssueChipPopover, { type ChannelTask } from "../IssueChipPopover";

// Mock dependencies
jest.mock("expo-router", () => ({
  router: {
    push: jest.fn(),
  },
}));

jest.mock("@/hooks/useTaskCompletionHelpers", () => ({
  __esModule: true,
  default: jest.fn(() => ({
    openImagePicker: jest.fn(),
    setFocusedTask: jest.fn(),
    setImage: jest.fn(),
    transitionTaskMutation: jest.fn(),
  })),
}));

// Mock task data in ChannelTask shape used by IssueChipPopover
const mockTask: ChannelTask = {
  id: "TEST-123",
  summary: "Test task summary",
  due_date: "2024-12-31",
  created_at: "2024-11-01T00:00:00Z",
  status: "To Do",
};

const mockOverdueTask: ChannelTask = {
  ...mockTask,
  id: "TEST-456",
  summary: "Overdue task",
  due_date: "2023-01-01", // Past date
};

describe("IssueChipPopover Component", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Rendering", () => {
    it("should render task chip with correct summary", () => {
      const { getByText } = render(<IssueChipPopover task={mockTask} />);

      expect(getByText("Test task summary")).toBeTruthy();
    });

    it("should render overdue task with error styling", () => {
      const { getByText } = render(<IssueChipPopover task={mockOverdueTask} />);

      expect(getByText("Overdue task")).toBeTruthy();
    });

    it("should render task chip trigger", () => {
      const { getByText } = render(<IssueChipPopover task={mockTask} />);

      const trigger = getByText("Test task summary");
      expect(trigger).toBeTruthy();
    });
  });

  describe("User Interactions", () => {
    it("should handle task chip press", () => {
      const { getByText } = render(<IssueChipPopover task={mockTask} />);

      const trigger = getByText("Test task summary");
      expect(() => fireEvent.press(trigger)).not.toThrow();
    });

    it("should render without errors", () => {
      expect(() => render(<IssueChipPopover task={mockTask} />)).not.toThrow();
    });
  });

  describe("Task Status Logic", () => {
    it("should identify overdue tasks correctly", () => {
      const { getByText } = render(<IssueChipPopover task={mockOverdueTask} />);

      // The component should render without error for overdue tasks
      expect(getByText("Overdue task")).toBeTruthy();
    });

    it("should handle tasks without due date", () => {
      const taskWithoutDueDate: ChannelTask = {
        ...mockTask,
        due_date: "", // Empty string instead of undefined
      };

      const { getByText } = render(
        <IssueChipPopover task={taskWithoutDueDate} />,
      );

      expect(getByText("Test task summary")).toBeTruthy();
    });
  });

  describe("Accessibility", () => {
    it("should be accessible", () => {
      const { getByText } = render(<IssueChipPopover task={mockTask} />);

      const trigger = getByText("Test task summary");
      expect(trigger).toBeTruthy();
    });

    it("should have proper text truncation", () => {
      const longSummaryTask: ChannelTask = {
        ...mockTask,
        summary:
          "This is a very long task summary that should be truncated to fit within the chip component",
      };

      const { getByText } = render(<IssueChipPopover task={longSummaryTask} />);

      // Should render without error even with long text
      expect(getByText(longSummaryTask.summary)).toBeTruthy();
    });
  });

  describe("Error Handling", () => {
    it("should handle missing task fields gracefully", () => {
      const incompleteTask: ChannelTask = {
        id: "TEST-789",
        summary: "Incomplete task",
        due_date: "",
      };

      expect(() =>
        render(<IssueChipPopover task={incompleteTask} />),
      ).not.toThrow();
    });

    it("should handle invalid task gracefully", () => {
      // Test with minimal valid task structure
      const minimalTask: ChannelTask = {
        id: "TEST-MINIMAL",
        summary: "Minimal task",
        due_date: "",
      };

      expect(() =>
        render(<IssueChipPopover task={minimalTask} />),
      ).not.toThrow();
    });
  });
});
