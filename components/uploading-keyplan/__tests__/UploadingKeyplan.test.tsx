import React from "react";
import { Alert, Text } from "react-native";
import { render, fireEvent, waitFor, act } from "@testing-library/react-native";
import { RecoilRoot, useRecoilValue } from "recoil";

import { keyplanUploadState } from "@/recoil/keyplanUploadState";

// ---------------------------------------------------------------------------
// Mocks – must be declared before the component is imported
// ---------------------------------------------------------------------------

// Prevent native MMKV from crashing during module resolution
jest.mock("react-native-mmkv", () => ({
  MMKV: jest.fn().mockImplementation(() => ({
    getString: jest.fn(),
    set: jest.fn(),
    delete: jest.fn(),
  })),
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock("expo-file-system", () => ({
  readAsStringAsync: jest.fn().mockResolvedValue("base64encodedcontent"),
  EncodingType: { Base64: "base64" },
}));

// Capture the mutateAsync so each test can control its behaviour
const mockMutateAsync = jest.fn();
jest.mock("@/hooks/react-query/useCreateKeyplan", () => ({
  useCreateKeyplans: () => ({ mutateAsync: mockMutateAsync }),
}));

// WelcomeScreen is irrelevant to upload logic – render nothing
jest.mock("../WelcomeScreen", () => ({
  WelcomeScreen: () => null,
}));

// AddKeyPlansScreen is replaced with a minimal stub that lets tests:
//   • add a file by pressing testID="add-file"
//   • remove a file by pressing testID="remove-file"
jest.mock("../AddKeyPlansScreen", () => {
  const { TouchableOpacity, Text } = require("react-native");
  return {
    AddKeyPlansScreen: ({ onFilesSelected, onRemoveFile }: any) => (
      <>
        <TouchableOpacity
          testID="add-file"
          onPress={() =>
            onFilesSelected([
              { name: "floor.pdf", size: 2048, uri: "file:///floor.pdf" },
            ])
          }
        >
          <Text>Add file</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="remove-file"
          onPress={() => onRemoveFile("stub-id")}
        >
          <Text>Remove file</Text>
        </TouchableOpacity>
      </>
    ),
  };
});

jest.mock("@/components/ui/box", () => ({
  Box: ({ children }: any) => <>{children}</>,
}));

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

/** Reads the keyplanUploadState atom and exposes it via a testID. */
const UploadStateReader = () => {
  const uploading = useRecoilValue(keyplanUploadState);
  return <Text testID="upload-state">{String(uploading)}</Text>;
};

const defaultProps = {
  projectName: "Test Project",
  projectKey: "TEST",
  projectId: "proj-1",
  onSkip: jest.fn(),
  onUploadSuccess: jest.fn(),
};

const renderComponent = (props = {}) => {
  const { UploadingKeyplan } = require("../UploadingKeyplan");
  return render(
    <RecoilRoot>
      <UploadingKeyplan {...defaultProps} {...props} />
      <UploadStateReader />
    </RecoilRoot>,
  );
};

/** Move the component from the 'welcome' stage to the 'addKeyPlans' stage. */
const advanceToAddKeyPlansStage = (getByText: any) => {
  fireEvent.press(getByText("actions.addYourKeyPlans"));
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("UploadingKeyplan", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // -------------------------------------------------------------------------
  // Loading state lifecycle
  // -------------------------------------------------------------------------
  describe("Loading state", () => {
    it("starts with loading state false", () => {
      const { getByTestId } = renderComponent();
      expect(getByTestId("upload-state").props.children).toBe("false");
    });

    it("sets loading state to true when upload starts", async () => {
      // mutateAsync never resolves — simulates a long-running request
      mockMutateAsync.mockImplementation(() => new Promise(() => {}));

      const { getByText, getByTestId } = renderComponent();
      advanceToAddKeyPlansStage(getByText);

      // Add a file then press Finish Up
      fireEvent.press(getByTestId("add-file"));

      await act(async () => {
        fireEvent.press(getByText("actions.finishUp"));
      });

      expect(getByTestId("upload-state").props.children).toBe("true");
    });

    it("keeps loading true after HTTP success (waits for WebSocket confirmation)", async () => {
      // mutateAsync resolves immediately but the component must NOT clear loading
      mockMutateAsync.mockImplementation(async (_args: any, callbacks: any) => {
        callbacks?.onSuccess?.({});
        return {};
      });

      const { getByText, getByTestId } = renderComponent();
      advanceToAddKeyPlansStage(getByText);
      fireEvent.press(getByTestId("add-file"));

      await act(async () => {
        fireEvent.press(getByText("actions.finishUp"));
      });

      await waitFor(() => {
        expect(mockMutateAsync).toHaveBeenCalled();
      });

      // Loading should remain true — the WebSocket handler clears it
      expect(getByTestId("upload-state").props.children).toBe("true");
    });

    it("clears loading state on HTTP error", async () => {
      const serverError = {
        response: { data: { message: "Server error" } },
      };

      mockMutateAsync.mockImplementation(async (_args: any, callbacks: any) => {
        callbacks?.onError?.(serverError);
      });

      const { getByText, getByTestId } = renderComponent();
      advanceToAddKeyPlansStage(getByText);
      fireEvent.press(getByTestId("add-file"));

      await act(async () => {
        fireEvent.press(getByText("actions.finishUp"));
      });

      await waitFor(() => {
        expect(getByTestId("upload-state").props.children).toBe("false");
      });
    });
  });

  // -------------------------------------------------------------------------
  // Error alerts
  // -------------------------------------------------------------------------
  describe("Error alerts", () => {
    it("shows server error message when HTTP error contains a message", async () => {
      const serverError = {
        response: {
          data: { message: "Upload failed. The document has 3 page(s)." },
        },
      };

      mockMutateAsync.mockImplementation(async (_args: any, callbacks: any) => {
        callbacks?.onError?.(serverError);
      });

      const { getByText, getByTestId } = renderComponent();
      advanceToAddKeyPlansStage(getByText);
      fireEvent.press(getByTestId("add-file"));

      await act(async () => {
        fireEvent.press(getByText("actions.finishUp"));
      });

      await waitFor(() => {
        expect(Alert.alert).toHaveBeenCalledWith(
          "details.uploadFailed",
          "Upload failed. The document has 3 page(s).",
          expect.any(Array),
        );
      });
    });

    it("shows a generic fallback message when the HTTP error has no message field", async () => {
      // Simulate a 500 error with no structured body
      const networkError = { response: { data: {} } };

      mockMutateAsync.mockImplementation(async (_args: any, callbacks: any) => {
        callbacks?.onError?.(networkError);
      });

      const { getByText, getByTestId } = renderComponent();
      advanceToAddKeyPlansStage(getByText);
      fireEvent.press(getByTestId("add-file"));

      await act(async () => {
        fireEvent.press(getByText("actions.finishUp"));
      });

      await waitFor(() => {
        expect(Alert.alert).toHaveBeenCalledWith(
          "details.uploadFailed",
          "details.genericUploadError",
          expect.any(Array),
        );
      });
    });

    it("does NOT show an Alert on HTTP success", async () => {
      mockMutateAsync.mockImplementation(async (_args: any, callbacks: any) => {
        callbacks?.onSuccess?.({});
        return {};
      });

      const { getByText, getByTestId } = renderComponent();
      advanceToAddKeyPlansStage(getByText);
      fireEvent.press(getByTestId("add-file"));

      await act(async () => {
        fireEvent.press(getByText("actions.finishUp"));
      });

      await waitFor(() => {
        expect(mockMutateAsync).toHaveBeenCalled();
      });

      expect(Alert.alert).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // onUploadSuccess callback
  // -------------------------------------------------------------------------
  describe("onUploadSuccess callback", () => {
    it("calls onUploadSuccess immediately when there are no files to upload", async () => {
      const onUploadSuccess = jest.fn();
      const { getByText } = renderComponent({ onUploadSuccess });

      advanceToAddKeyPlansStage(getByText);

      // Press Finish Up without adding any files
      await act(async () => {
        fireEvent.press(getByText("actions.finishUp"));
      });

      expect(onUploadSuccess).toHaveBeenCalled();
      expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    it("calls onUploadSuccess after all HTTP POSTs resolve", async () => {
      const onUploadSuccess = jest.fn();

      mockMutateAsync.mockImplementation(async (_args: any, callbacks: any) => {
        callbacks?.onSuccess?.({});
        return {};
      });

      const { getByText, getByTestId } = renderComponent({ onUploadSuccess });
      advanceToAddKeyPlansStage(getByText);
      fireEvent.press(getByTestId("add-file"));

      await act(async () => {
        fireEvent.press(getByText("actions.finishUp"));
      });

      await waitFor(() => {
        expect(onUploadSuccess).toHaveBeenCalled();
      });
    });
  });

  // -------------------------------------------------------------------------
  // Button disabled state
  // -------------------------------------------------------------------------
  describe("Button disabled state", () => {
    it("disables the Finish Up button while upload is in progress", async () => {
      mockMutateAsync.mockImplementation(() => new Promise(() => {}));

      const { getByText, getByTestId, queryByText } = renderComponent();
      advanceToAddKeyPlansStage(getByText);
      fireEvent.press(getByTestId("add-file"));

      await act(async () => {
        fireEvent.press(getByText("actions.finishUp"));
      });

      // The button text is replaced by ActivityIndicator while uploading
      expect(queryByText("actions.finishUp")).toBeNull();
      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    });
  });
});
