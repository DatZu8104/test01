import fs from "fs";
import path from "path";
import { Platform } from "react-native";

const sourceCode = fs.readFileSync(
  path.resolve(__dirname, "take-photo.tsx"),
  "utf8",
);

const sliceBetween = (start: string, end: string): string => {
  const startIdx = sourceCode.indexOf(start);
  const endIdx = sourceCode.indexOf(end, startIdx + 1);
  return sourceCode.substring(
    startIdx,
    endIdx !== -1 ? endIdx : sourceCode.length,
  );
};

const pinStepSection = sliceBetween(
  'if (photoPins[currentPhotoIndex] && step !== "pre")',
  'if (step === "post")',
);

const postStart = sourceCode.indexOf('if (step === "post")');
const nextBoundary = sourceCode.indexOf("if (step ===", postStart + 1);
const postStepSection = sourceCode.substring(
  postStart,
  nextBoundary !== -1 ? nextBoundary : sourceCode.length,
);

const managePinModalSection = sliceBetween(
  "{isBottomSheetOpen && (",
  "{isKeyplanBottomSheetOpen && (",
);

describe("TakePhotoScreen — UI changes", () => {
  describe("StatusBar", () => {
    it("renders StatusBar with light-content on pin step", () => {
      expect(pinStepSection).toContain('<StatusBar barStyle="light-content"');
    });

    it("renders StatusBar with light-content on post step", () => {
      expect(postStepSection).toContain('<StatusBar barStyle="light-content"');
    });

    it("imports StatusBar from react-native", () => {
      expect(sourceCode).toMatch(/StatusBar[\s\S]*from "react-native"/);
    });
  });

  describe("Pin-to-plan image", () => {
    it("uses PNG source instead of SVG", () => {
      expect(sourceCode).toContain(
        'require("@/assets/images/pin-to-plan.png")',
      );
      expect(sourceCode).not.toContain(
        'pinToPlanImage = require("@/assets/images/pin-to-plan.svg")',
      );
    });
  });

  describe("Floating buttons when pin is active", () => {
    it("includes photoPins guard in floating buttons condition", () => {
      expect(sourceCode).toContain("!photoPins[currentPhotoIndex]");
    });
  });

  describe("Pin step layout", () => {
    it("has black status bar background view in pin step", () => {
      expect(pinStepSection).toContain("styles.statusBarOverlay");
      expect(pinStepSection).toContain("height: insets.top");
      expect(sourceCode).toContain('backgroundColor: "#000000"');
      expect(sourceCode).toContain("statusBarOverlay");
    });

    it("positions pin-to-plan preview with top padding", () => {
      expect(pinStepSection).toContain('paddingTop: "');
    });

    it("has floating back and pencil buttons in pin step", () => {
      expect(pinStepSection).toContain("chevron-back-outline");
      expect(pinStepSection).toContain("<Pencil");
    });

    it("uses StyleSheet entries for floating buttons", () => {
      expect(pinStepSection).toContain("styles.floatingButtonLeft");
      expect(pinStepSection).toContain("styles.floatingButtonRight");
    });
  });

  describe("Manage pin modal dismiss on backdrop tap", () => {
    it("has TouchableWithoutFeedback backdrop for dismissing", () => {
      expect(managePinModalSection).toContain("TouchableWithoutFeedback");
      expect(managePinModalSection).toContain("setIsBottomSheetOpen(false)");
      expect(managePinModalSection).toContain("absoluteFillObject");
    });
  });
});
