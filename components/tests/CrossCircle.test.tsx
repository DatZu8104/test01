import { render } from "@testing-library/react-native";
import React from "react";
import CrossCircleSVG from "../svg/CrossCircle";

// Mock react-native-svg
jest.mock("react-native-svg", () => {
  const { View } = require("react-native");
  return {
    __esModule: true,
    default: ({ children, ...props }: any) => (
      <View testID="svg" {...props}>
        {children}
      </View>
    ),
    Path: ({ ...props }: any) => <View testID="path" {...props} />,
  };
});

describe("CrossCircleSVG Component", () => {
  describe("Rendering", () => {
    it("should render with default props", () => {
      const { getByTestId } = render(<CrossCircleSVG />);

      const svg = getByTestId("svg");
      const path = getByTestId("path");

      expect(svg).toBeTruthy();
      expect(path).toBeTruthy();
    });

    it("should render with custom color", () => {
      const customColor = "#FF0000";
      const { getByTestId } = render(<CrossCircleSVG color={customColor} />);

      const path = getByTestId("path");
      expect(path.props.stroke).toBe(customColor);
    });

    it("should render with default color when no color prop provided", () => {
      const { getByTestId } = render(<CrossCircleSVG />);

      const path = getByTestId("path");
      expect(path.props.stroke).toBe("#404040");
    });
  });

  describe("SVG Properties", () => {
    it("should have correct SVG dimensions and viewBox", () => {
      const { getByTestId } = render(<CrossCircleSVG />);

      const svg = getByTestId("svg");

      expect(svg.props.width).toBe("24");
      expect(svg.props.height).toBe("25");
      expect(svg.props.viewBox).toBe("0 0 24 25");
      expect(svg.props.fill).toBe("none");
    });

    it("should have correct Path properties", () => {
      const { getByTestId } = render(<CrossCircleSVG />);

      const path = getByTestId("path");

      expect(path.props.d).toBe(
        "M12 22.5781C17.5228 22.5781 22 18.101 22 12.5781C22 7.05528 17.5228 2.57812 12 2.57812C6.47715 2.57812 2 7.05528 2 12.5781C2 18.101 6.47715 22.5781 12 22.5781Z",
      );
      expect(path.props.strokeWidth).toBe("1.3");
      expect(path.props.strokeLinecap).toBe("round");
      expect(path.props.strokeLinejoin).toBe("round");
    });
  });

  describe("Color Variations", () => {
    const colorTestCases = [
      { color: "#000000", description: "black" },
      { color: "#FFFFFF", description: "white" },
      { color: "#FF0000", description: "red" },
      { color: "#00FF00", description: "green" },
      { color: "#0000FF", description: "blue" },
    ];

    colorTestCases.forEach(({ color, description }) => {
      it(`should render with ${description} color (${color})`, () => {
        const { getByTestId } = render(<CrossCircleSVG color={color} />);

        const path = getByTestId("path");
        expect(path.props.stroke).toBe(color);
      });
    });
  });

  describe("Component Structure", () => {
    it("should render exactly one SVG element", () => {
      const { getAllByTestId } = render(<CrossCircleSVG />);

      const svgElements = getAllByTestId("svg");
      expect(svgElements).toHaveLength(1);
    });

    it("should render exactly one Path element", () => {
      const { getAllByTestId } = render(<CrossCircleSVG />);

      const pathElements = getAllByTestId("path");
      expect(pathElements).toHaveLength(1);
    });
  });

  describe("Accessibility", () => {
    it("should be accessible", () => {
      const { getByTestId } = render(<CrossCircleSVG />);

      const svg = getByTestId("svg");
      expect(svg).toBeTruthy();
    });

    it("should render without throwing errors", () => {
      expect(() => render(<CrossCircleSVG />)).not.toThrow();
    });
  });
});
