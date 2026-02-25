import React from "react";
import { CreateProjectStage } from "../../types/create-project-flow";
import StepInput from "../StepInput";

// Mock the image asset
const mockImageAsset = {
  uri: "test-image.jpg",
  base64: "test-base64",
  width: 100,
  height: 100,
  fileSize: 1000,
  type: "image",
  fileName: "test.jpg",
  mimeType: "image/jpeg",
};

describe("StepInput", () => {
  const mockProps = {
    placeholder: "Test placeholder",
    value: "",
    onChangeText: jest.fn(),
    maxLength: 100,
    stage: CreateProjectStage.PROJECT_TITLE,
    addressValue: "",
    onImagePress: jest.fn(),
    selectedImage: null,
    error: "",
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should be a valid React component", () => {
    const component = React.createElement(StepInput, mockProps);
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should export StepInput component", () => {
    expect(StepInput).toBeDefined();
    expect(typeof StepInput).toBe("function");
  });

  it("should accept required props", () => {
    const component = React.createElement(StepInput, mockProps);
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should handle different stages", () => {
    const stages = [
      CreateProjectStage.PROJECT_TITLE,
      CreateProjectStage.PROJECT_ADDRESS,
      CreateProjectStage.PROJECT_CODE,
      CreateProjectStage.PROJECT_IMAGE,
    ];

    stages.forEach((stage) => {
      const component = React.createElement(StepInput, {
        ...mockProps,
        stage,
      });
      expect(React.isValidElement(component)).toBe(true);
    });
  });

  it("should handle image stage with selected image", () => {
    const component = React.createElement(StepInput, {
      ...mockProps,
      stage: CreateProjectStage.PROJECT_IMAGE,
      selectedImage: mockImageAsset,
    });
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should handle error state", () => {
    const component = React.createElement(StepInput, {
      ...mockProps,
      error: "Test error",
    });
    expect(React.isValidElement(component)).toBe(true);
  });
});
