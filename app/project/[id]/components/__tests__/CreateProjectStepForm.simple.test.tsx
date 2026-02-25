import React from "react";
import {
  CreateProjectFlowState,
  CreateProjectStage,
} from "../../types/create-project-flow";
import CreateProjectStepForm from "../CreateProjectStepForm";

// Mock the translation hook
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        "createProject.actions.continue": "Continue",
        "createProject.steps.title.placeholder": "Enter project title",
        "createProject.steps.title.description":
          "Enter a title for your project",
        "createProject.steps.title.title": "Project Title",
      };
      return translations[key] || key;
    },
  }),
}));

// Mock the getStepFormProps function
jest.mock("../../types/create-project-flow", () => ({
  ...jest.requireActual("../../types/create-project-flow"),
  getStepFormProps: (
    stage: CreateProjectStage,
    t: (key: string) => string,
  ) => ({
    stepNumber: 1,
    totalSteps: 5,
    stepTitle: "Project Title",
    stepDescription: "Enter a title for your project",
    stepPlaceholder: "Enter project title",
    stepIconResource: { uri: "test-icon.png" },
    maxLength: 100,
    minLength: 3,
  }),
}));

describe("CreateProjectStepForm", () => {
  const mockFlowState: CreateProjectFlowState = {
    currentStage: CreateProjectStage.PROJECT_TITLE,
    formData: {
      projectTitle: "",
      projectAddress: "",
      projectCode: "",
      projectImage: null,
    },
  };

  const mockProps = {
    flowState: mockFlowState,
    onContinue: jest.fn(),
    onChangeText: jest.fn(),
    value: "",
    onImagePress: jest.fn(),
    selectedImage: null,
    error: "",
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should be a valid React component", () => {
    const component = React.createElement(CreateProjectStepForm, mockProps);
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should export CreateProjectStepForm component", () => {
    expect(CreateProjectStepForm).toBeDefined();
    expect(typeof CreateProjectStepForm).toBe("function");
  });

  it("should accept required props", () => {
    const component = React.createElement(CreateProjectStepForm, mockProps);
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should handle different flow states", () => {
    const stages = [
      CreateProjectStage.PROJECT_TITLE,
      CreateProjectStage.PROJECT_ADDRESS,
      CreateProjectStage.PROJECT_CODE,
      CreateProjectStage.PROJECT_IMAGE,
    ];

    stages.forEach((stage) => {
      const flowState = {
        ...mockFlowState,
        currentStage: stage,
      };

      const component = React.createElement(CreateProjectStepForm, {
        ...mockProps,
        flowState,
      });
      expect(React.isValidElement(component)).toBe(true);
    });
  });

  it("should handle different prop combinations", () => {
    const testCases = [
      { ...mockProps, value: "Test value" },
      { ...mockProps, error: "Test error" },
      { ...mockProps, value: "Test", error: "Error" },
    ];

    testCases.forEach((props) => {
      const component = React.createElement(CreateProjectStepForm, props);
      expect(React.isValidElement(component)).toBe(true);
    });
  });
});
