import { render } from "@testing-library/react-native";
import React from "react";
import { Text, View } from "react-native";
import SafeAreaViewWrapper from "../SafeAreaViewWrapper";

// Mock react-native-safe-area-context
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: jest.fn(() => ({
    top: 44,
    bottom: 34,
    left: 0,
    right: 0,
  })),
}));

describe("SafeAreaViewWrapper Component", () => {
  describe("Rendering", () => {
    it("should render children correctly", () => {
      const { getByText } = render(
        <SafeAreaViewWrapper>
          <Text>Test Content</Text>
        </SafeAreaViewWrapper>,
      );

      expect(getByText("Test Content")).toBeTruthy();
    });

    it("should render with multiple children", () => {
      const { getByText } = render(
        <SafeAreaViewWrapper>
          <Text>First Child</Text>
          <Text>Second Child</Text>
        </SafeAreaViewWrapper>,
      );

      expect(getByText("First Child")).toBeTruthy();
      expect(getByText("Second Child")).toBeTruthy();
    });

    it("should render without throwing errors", () => {
      expect(() =>
        render(
          <SafeAreaViewWrapper>
            <Text>Test</Text>
          </SafeAreaViewWrapper>,
        ),
      ).not.toThrow();
    });
  });

  describe("Safe Area Insets", () => {
    it("should apply safe area insets when useInsets is true", () => {
      const { getByTestId } = render(
        <SafeAreaViewWrapper useInsets={true} testID="safe-area-wrapper">
          <Text>Test Content</Text>
        </SafeAreaViewWrapper>,
      );

      const wrapper = getByTestId("safe-area-wrapper");
      expect(wrapper.props.style).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            paddingTop: 44,
            paddingBottom: 34,
            paddingLeft: 0,
            paddingRight: 0,
          }),
        ]),
      );
    });

    it("should not apply safe area insets when useInsets is false", () => {
      const { getByTestId } = render(
        <SafeAreaViewWrapper useInsets={false} testID="safe-area-wrapper">
          <Text>Test Content</Text>
        </SafeAreaViewWrapper>,
      );

      const wrapper = getByTestId("safe-area-wrapper");
      expect(wrapper.props.style).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            paddingTop: 44,
            paddingBottom: 34,
            paddingLeft: 0,
            paddingRight: 0,
          }),
        ]),
      );
    });

    it("should not apply safe area insets when useInsets is undefined", () => {
      const { getByTestId } = render(
        <SafeAreaViewWrapper testID="safe-area-wrapper">
          <Text>Test Content</Text>
        </SafeAreaViewWrapper>,
      );

      const wrapper = getByTestId("safe-area-wrapper");
      expect(wrapper.props.style).not.toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            paddingTop: 44,
            paddingBottom: 34,
            paddingLeft: 0,
            paddingRight: 0,
          }),
        ]),
      );
    });
  });

  describe("Style Handling", () => {
    it("should apply custom style correctly", () => {
      const customStyle = { backgroundColor: "red", flex: 1 };
      const { getByTestId } = render(
        <SafeAreaViewWrapper style={customStyle} testID="safe-area-wrapper">
          <Text>Test Content</Text>
        </SafeAreaViewWrapper>,
      );

      const wrapper = getByTestId("safe-area-wrapper");
      expect(wrapper.props.style).toEqual(
        expect.arrayContaining([customStyle]),
      );
    });

    it("should merge custom style with safe area insets when useInsets is true", () => {
      const customStyle = { backgroundColor: "blue" };
      const { getByTestId } = render(
        <SafeAreaViewWrapper
          style={customStyle}
          useInsets={true}
          testID="safe-area-wrapper"
        >
          <Text>Test Content</Text>
        </SafeAreaViewWrapper>,
      );

      const wrapper = getByTestId("safe-area-wrapper");
      expect(wrapper.props.style).toEqual(
        expect.arrayContaining([
          customStyle,
          expect.objectContaining({
            paddingTop: 44,
            paddingBottom: 34,
            paddingLeft: 0,
            paddingRight: 0,
          }),
        ]),
      );
    });

    it("should handle array of styles", () => {
      const style1 = { backgroundColor: "red" };
      const style2 = { margin: 10 };
      const { getByTestId } = render(
        <SafeAreaViewWrapper
          style={[style1, style2]}
          testID="safe-area-wrapper"
        >
          <Text>Test Content</Text>
        </SafeAreaViewWrapper>,
      );

      const wrapper = getByTestId("safe-area-wrapper");
      expect(wrapper.props.style).toEqual(
        expect.arrayContaining([[style1, style2], undefined]),
      );
    });
  });

  describe("Props Forwarding", () => {
    it("should forward additional props to SafeAreaView", () => {
      const { getByTestId } = render(
        <SafeAreaViewWrapper
          testID="safe-area-wrapper"
          accessibilityLabel="Test wrapper"
          accessible={true}
        >
          <Text>Test Content</Text>
        </SafeAreaViewWrapper>,
      );

      const wrapper = getByTestId("safe-area-wrapper");
      expect(wrapper.props.accessibilityLabel).toBe("Test wrapper");
      expect(wrapper.props.accessible).toBe(true);
    });

    it("should forward ViewProps correctly", () => {
      const { getByTestId } = render(
        <SafeAreaViewWrapper
          testID="safe-area-wrapper"
          pointerEvents="box-none"
          removeClippedSubviews={true}
        >
          <Text>Test Content</Text>
        </SafeAreaViewWrapper>,
      );

      const wrapper = getByTestId("safe-area-wrapper");
      expect(wrapper.props.pointerEvents).toBe("box-none");
      expect(wrapper.props.removeClippedSubviews).toBe(true);
    });
  });

  describe("Edge Cases", () => {
    it("should handle empty children", () => {
      const { getByTestId } = render(
        <SafeAreaViewWrapper testID="safe-area-wrapper">
          {null}
        </SafeAreaViewWrapper>,
      );

      const wrapper = getByTestId("safe-area-wrapper");
      expect(wrapper).toBeTruthy();
    });

    it("should handle undefined children", () => {
      const { getByTestId } = render(
        <SafeAreaViewWrapper testID="safe-area-wrapper">
          {undefined}
        </SafeAreaViewWrapper>,
      );

      const wrapper = getByTestId("safe-area-wrapper");
      expect(wrapper).toBeTruthy();
    });

    it("should handle complex nested children", () => {
      const { getByTestId } = render(
        <SafeAreaViewWrapper testID="safe-area-wrapper">
          <View testID="nested-view">
            <Text>Nested Content</Text>
          </View>
        </SafeAreaViewWrapper>,
      );

      const wrapper = getByTestId("safe-area-wrapper");
      const nestedView = getByTestId("nested-view");
      expect(wrapper).toBeTruthy();
      expect(nestedView).toBeTruthy();
    });
  });

  describe("Type Safety", () => {
    it("should accept React.ReactNode children", () => {
      const { getByText, getByTestId } = render(
        <SafeAreaViewWrapper testID="safe-area-wrapper">
          <Text>String content</Text>
          {123}
          {true && <Text>Conditional content</Text>}
        </SafeAreaViewWrapper>,
      );

      expect(getByText("String content")).toBeTruthy();
      expect(getByText("Conditional content")).toBeTruthy();

      // Check that the number 123 is rendered as a child
      const wrapper = getByTestId("safe-area-wrapper");
      expect(wrapper.children).toHaveLength(3);
    });
  });

  describe("Component Structure", () => {
    it("should render exactly one SafeAreaView element", () => {
      const { getAllByTestId } = render(
        <SafeAreaViewWrapper testID="safe-area-wrapper">
          <Text>Test Content</Text>
        </SafeAreaViewWrapper>,
      );

      const safeAreaElements = getAllByTestId("safe-area-wrapper");
      expect(safeAreaElements).toHaveLength(1);
    });

    it("should maintain proper component hierarchy", () => {
      const { getByTestId } = render(
        <SafeAreaViewWrapper testID="safe-area-wrapper">
          <View testID="child-view">
            <Text>Test Content</Text>
          </View>
        </SafeAreaViewWrapper>,
      );

      const wrapper = getByTestId("safe-area-wrapper");
      const childView = getByTestId("child-view");

      expect(wrapper).toBeTruthy();
      expect(childView).toBeTruthy();
    });
  });
});
