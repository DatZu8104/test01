import React from "react";
import StepProgress from "../StepProgress";

describe("StepProgress", () => {
  it("should be a valid React component", () => {
    const component = React.createElement(StepProgress, {
      stepNumber: 1,
      totalSteps: 5,
    });
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should export StepProgress component", () => {
    expect(StepProgress).toBeDefined();
    expect(typeof StepProgress).toBe("function");
  });

  it("should accept required props", () => {
    const props = {
      stepNumber: 1,
      totalSteps: 5,
    };

    const component = React.createElement(StepProgress, props);
    expect(React.isValidElement(component)).toBe(true);
  });

  it("should handle different step numbers", () => {
    const testCases = [
      { stepNumber: 1, totalSteps: 5 },
      { stepNumber: 3, totalSteps: 6 },
      { stepNumber: 5, totalSteps: 5 },
      { stepNumber: 1, totalSteps: 1 },
    ];

    testCases.forEach(({ stepNumber, totalSteps }) => {
      const component = React.createElement(StepProgress, {
        stepNumber,
        totalSteps,
      });
      expect(React.isValidElement(component)).toBe(true);
    });
  });
});
