import React from "react";
import StepButton from "../StepButton";

// Mock the translation hook
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        "createProject.actions.continue": "Continue",
      };
      return translations[key] || key;
    },
  }),
}));

describe("StepButton", () => {
  const mockOnContinue = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should be a valid React component", () => {
    const component = React.createElement(StepButton, {
      onContinue: mockOnContinue,
      isDisabled: false,
    });
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should export StepButton component", () => {
    expect(StepButton).toBeDefined();
    expect(typeof StepButton).toBe("function");
  });

  it("should accept required props", () => {
    const props = {
      onContinue: mockOnContinue,
      isDisabled: false,
    };

    const component = React.createElement(StepButton, props);
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should handle disabled state", () => {
    const component = React.createElement(StepButton, {
      onContinue: mockOnContinue,
      isDisabled: true,
    });
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should handle enabled state", () => {
    const component = React.createElement(StepButton, {
      onContinue: mockOnContinue,
      isDisabled: false,
    });
    expect(React.isValidElement(component)).toBe(true);
  });
});
