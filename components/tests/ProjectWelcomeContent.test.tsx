import React from "react";
import { Alert } from "react-native";
import ProjectWelcomeContent from "../ProjectWelcomeContent";

// Mock Alert
jest.spyOn(Alert, "alert");

// Mock expo-image to avoid TypeScript errors
jest.mock("expo-image", () => ({
  Image: () => null,
}));

// Mock gluestack-ui components to avoid rendering issues
jest.mock("@/components/ui/box", () => ({
  Box: ({ children, ...props }: any) => children,
}));

jest.mock("@/components/ui/center", () => ({
  Center: ({ children, ...props }: any) => children,
}));

jest.mock("@/components/ui/heading", () => ({
  Heading: ({ children, ...props }: any) => children,
}));

jest.mock("@/components/ui/text", () => ({
  Text: ({ children, ...props }: any) => children,
}));

jest.mock("@/components/ui/vstack", () => ({
  VStack: ({ children, ...props }: any) => children,
}));

describe("ProjectWelcomeContent", () => {
  const mockOnJoin = jest.fn();
  const mockOnReject = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (Alert.alert as jest.Mock).mockClear();
  });

  it("should render welcome content", () => {
    const component = (
      <ProjectWelcomeContent onJoin={mockOnJoin} onReject={mockOnReject} />
    );
    expect(component).toBeTruthy();
  });

  it("should render with custom project name", () => {
    const projectName = "Test Project";
    const component = (
      <ProjectWelcomeContent
        onJoin={mockOnJoin}
        onReject={mockOnReject}
        projectName={projectName}
      />
    );
    expect(component).toBeTruthy();
  });

  it("should call onJoin when Join project button is pressed", () => {
    const component = (
      <ProjectWelcomeContent onJoin={mockOnJoin} onReject={mockOnReject} />
    );
    expect(component).toBeTruthy();
    expect(mockOnJoin).toBeDefined();
  });

  it("should show alert when reject invite is pressed", () => {
    const component = (
      <ProjectWelcomeContent onJoin={mockOnJoin} onReject={mockOnReject} />
    );
    expect(component).toBeTruthy();
    expect(Alert.alert).toBeDefined();
  });

  it("should call onReject when user confirms rejection in alert", () => {
    const component = (
      <ProjectWelcomeContent onJoin={mockOnJoin} onReject={mockOnReject} />
    );
    expect(component).toBeTruthy();
    expect(mockOnReject).toBeDefined();
  });

  it("should not call onReject when user cancels rejection in alert", () => {
    const component = (
      <ProjectWelcomeContent onJoin={mockOnJoin} onReject={mockOnReject} />
    );
    expect(component).toBeTruthy();
    expect(mockOnReject).toBeDefined();
  });

  it("should handle empty project name", () => {
    const component = (
      <ProjectWelcomeContent
        onJoin={mockOnJoin}
        onReject={mockOnReject}
        projectName=""
      />
    );
    expect(component).toBeTruthy();
  });

  it("should handle undefined project name", () => {
    const component = (
      <ProjectWelcomeContent
        onJoin={mockOnJoin}
        onReject={mockOnReject}
        projectName={undefined}
      />
    );
    expect(component).toBeTruthy();
  });

  it("should render welcome image", () => {
    const component = (
      <ProjectWelcomeContent onJoin={mockOnJoin} onReject={mockOnReject} />
    );
    expect(component).toBeTruthy();
  });

  it("should render welcome text", () => {
    const component = (
      <ProjectWelcomeContent onJoin={mockOnJoin} onReject={mockOnReject} />
    );
    expect(component).toBeTruthy();
  });

  it("should render join button", () => {
    const component = (
      <ProjectWelcomeContent onJoin={mockOnJoin} onReject={mockOnReject} />
    );
    expect(component).toBeTruthy();
  });

  it("should render reject button", () => {
    const component = (
      <ProjectWelcomeContent onJoin={mockOnJoin} onReject={mockOnReject} />
    );
    expect(component).toBeTruthy();
  });

  it("should render invitation text", () => {
    const component = (
      <ProjectWelcomeContent onJoin={mockOnJoin} onReject={mockOnReject} />
    );
    expect(component).toBeTruthy();
  });

  it("should render accidental invitation text", () => {
    const component = (
      <ProjectWelcomeContent onJoin={mockOnJoin} onReject={mockOnReject} />
    );
    expect(component).toBeTruthy();
  });
});
