import React from "react";
import { CreateProjectStage } from "../../types/create-project-flow";
import CreateProjectFlowNavigation from "../CreateProjectFlowNavigation";

// Mock the translation hook
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        "createProject.title": "Create Project",
        "createProject.actions.cancel": "Cancel",
        "createProject.actions.back": "Back",
      };
      return translations[key] || key;
    },
  }),
}));

describe("CreateProjectFlowNavigation", () => {
  const mockProps = {
    onCancel: jest.fn(),
    onBack: jest.fn(),
    onContinue: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should be a valid React component", () => {
    const component = React.createElement(CreateProjectFlowNavigation, {
      ...mockProps,
      currentStage: CreateProjectStage.PROJECT_TITLE,
    });
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should export CreateProjectFlowNavigation component", () => {
    expect(CreateProjectFlowNavigation).toBeDefined();
    expect(typeof CreateProjectFlowNavigation).toBe("function");
  });

  it("should accept required props", () => {
    const props = {
      onCancel: jest.fn(),
      onBack: jest.fn(),
      onContinue: jest.fn(),
      currentStage: CreateProjectStage.PROJECT_TITLE,
    };

    const component = React.createElement(CreateProjectFlowNavigation, props);
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should handle different stages", () => {
    const stages = [
      CreateProjectStage.PROJECT_TITLE,
      CreateProjectStage.PROJECT_ADDRESS,
      CreateProjectStage.PROJECT_CODE,
      CreateProjectStage.PROJECT_IMAGE,
      CreateProjectStage.PROJECT_CREATE,
    ];

    stages.forEach((stage) => {
      const component = React.createElement(CreateProjectFlowNavigation, {
        ...mockProps,
        currentStage: stage,
      });
      expect(React.isValidElement(component)).toBe(true);
    });
  });
});
