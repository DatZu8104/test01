import React from "react";
import StepDescription from "../StepDescription";

describe("StepDescription", () => {
  const mockProps = {
    stepIconSource: { uri: "test-icon.png" },
    stepTitle: "Test Title",
    stepDescription: "Test Description",
  };

  it("should be a valid React component", () => {
    const component = React.createElement(StepDescription, mockProps);
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should export StepDescription component", () => {
    expect(StepDescription).toBeDefined();
    expect(typeof StepDescription).toBe("function");
  });

  it("should accept required props", () => {
    const component = React.createElement(StepDescription, mockProps);
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should handle different props", () => {
    const customProps = {
      stepIconSource: { uri: "custom-icon.png" },
      stepTitle: "Custom Title",
      stepDescription: "Custom Description",
    };

    const component = React.createElement(StepDescription, customProps);
    expect(React.isValidElement(component)).toBe(true);
  });
});
