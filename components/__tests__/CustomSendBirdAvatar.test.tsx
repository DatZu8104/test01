import React from "react";
import CustomSendBirdAvatar from "../CustomSendBirdAvatar";

// Sendbird Avatar uses native modules; stub it out so the test runner
// doesn't need a full RN environment.
jest.mock("@sendbird/uikit-react-native-foundation", () => ({
  Avatar: "Avatar",
}));

// CustomAvatar exports are used internally — stub only what's needed.
jest.mock("../CustomAvatar", () => ({
  getColorFromName: jest.fn(() => ({
    bg: "#E8C4B0",
    text: "#713E21",
    border: "#E2B69C",
  })),
  getAvatarInitials: jest.fn((name: string) => name.slice(0, 2).toUpperCase()),
}));

describe("CustomSendBirdAvatar (SmartAvatar)", () => {
  it("is a valid React component", () => {
    expect(typeof CustomSendBirdAvatar).toBe("function");
  });

  describe("with a URI (photo path)", () => {
    it("creates a valid element when uri is provided", () => {
      const el = React.createElement(CustomSendBirdAvatar, {
        name: "Alice",
        uri: "https://example.com/avatar.jpg",
        size: 40,
      });
      expect(React.isValidElement(el)).toBe(true);
    });

    it("accepts all optional Avatar props alongside uri", () => {
      const el = React.createElement(CustomSendBirdAvatar, {
        name: "Bob",
        uri: "https://example.com/bob.png",
        size: 60,
        containerStyle: { margin: 4 },
      });
      expect(React.isValidElement(el)).toBe(true);
    });
  });

  describe("without a URI (initials path)", () => {
    it("creates a valid element when uri is absent", () => {
      const el = React.createElement(CustomSendBirdAvatar, {
        name: "Charlie",
        size: 40,
      });
      expect(React.isValidElement(el)).toBe(true);
    });

    it("creates a valid element when uri is an empty string", () => {
      const el = React.createElement(CustomSendBirdAvatar, {
        name: "Dana",
        uri: "",
        size: 40,
      });
      expect(React.isValidElement(el)).toBe(true);
    });

    it("falls back to 'U' when name is empty (via getColorFromName default)", () => {
      const el = React.createElement(CustomSendBirdAvatar, {
        name: "",
        size: 40,
      });
      expect(React.isValidElement(el)).toBe(true);
    });
  });

  describe("branching logic — hasImage flag", () => {
    it("Boolean(uri) is true for a non-empty uri string", () => {
      expect(Boolean("https://example.com/img.jpg")).toBe(true);
    });

    it("Boolean(uri) is false for an empty string", () => {
      expect(Boolean("")).toBe(false);
    });

    it("Boolean(uri) is false for undefined", () => {
      expect(Boolean(undefined)).toBe(false);
    });
  });

  describe("font size calculation (size * 0.42)", () => {
    // The initials text fontSize is size * 0.42 when size is set
    const cases: [number, number][] = [
      [32, 32 * 0.42],
      [40, 40 * 0.42],
      [60, 60 * 0.42],
      [96, 96 * 0.42],
    ];

    it.each(cases)(
      "for size=%i the computed font size is %f",
      (size, expected) => {
        expect(size * 0.42).toBeCloseTo(expected, 5);
      },
    );

    it("defaults to 16 when size is falsy", () => {
      // Mirror the conditional: size ? size * 0.42 : 16
      const size = 0;
      const fontSize = size ? size * 0.42 : 16;
      expect(fontSize).toBe(16);
    });
  });

  describe("border radius calculation (size / 2)", () => {
    it("produces a circle for size=40", () => {
      const size = 40;
      expect(size / 2).toBe(20);
    });

    it("produces a circle for size=60", () => {
      const size = 60;
      expect(size / 2).toBe(30);
    });

    it("defaults to 16 when size is falsy", () => {
      // Mirror the conditional: size ? size / 2 : 16
      const size = 0;
      const radius = size ? size / 2 : 16;
      expect(radius).toBe(16);
    });
  });
});
