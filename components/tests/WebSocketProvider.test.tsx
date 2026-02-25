/**
 * Tests for WebSocketProvider
 *
 * Verifies that WS callback handlers produce the correct side-effects
 * (Alert shown, keyplanUploadState cleared) for:
 *
 *   - onKeyplanMultiPageWarning  ← was missing Alert entirely (now fixed)
 *   - onKeyplanCreated           ← regression guard (must NOT show Alert)
 */
import React from "react";
import { Alert, Text } from "react-native";
import { render, act } from "@testing-library/react-native";
import { RecoilRoot, useRecoilValue } from "recoil";

import { keyplanUploadState } from "@/recoil/keyplanUploadState";
import type {
  KeyplanCreatedPayload,
  KeyplanMultiPagePayload,
} from "@/utils/websocket";

// ---------------------------------------------------------------------------
// Native / storage mocks (before any module is imported)
// ---------------------------------------------------------------------------

jest.mock("react-native-mmkv", () => ({
  MMKV: jest.fn().mockImplementation(() => ({
    getString: jest.fn(),
    set: jest.fn(),
    delete: jest.fn(),
  })),
}));

// authState has an mmkv persistence effect – replace it with a plain atom
// so RecoilRoot doesn't hit native storage during tests.
jest.mock("@/recoil/authAtom", () => {
  const { atom } = require("recoil");
  return {
    authState: atom({
      key: "__test__authState__WebSocketProvider__",
      default: {
        token: "",
        user: null,
        phoneNumber: "",
        refreshToken: "",
        expiresAt: 0,
      },
    }),
    initialValue: {
      token: "",
      user: null,
      phoneNumber: "",
      refreshToken: "",
      expiresAt: 0,
    },
  };
});

// ---------------------------------------------------------------------------
// Hook / dependency mocks
// ---------------------------------------------------------------------------

// useAppWebSocket is the single entry-point for all WS callbacks.
// We use jest.fn() so each test can configure it via mockImplementation.
jest.mock("@/hooks/useAppWebSocket", () => ({
  useAppWebSocket: jest.fn(),
}));

jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    setQueryData: jest.fn(),
    invalidateQueries: jest.fn(),
    removeQueries: jest.fn(),
  }),
}));

jest.mock("@/hooks/react-query/useGetCurrentUser", () => ({
  __esModule: true,
  default: () => ({ data: { user_uuid: "user-1" } }),
}));

jest.mock("@/components/ToastProvider", () => ({
  useToast: () => ({ show: jest.fn() }),
}));

jest.mock("@/hooks/useDispatchExportNotification", () => ({
  __esModule: true,
  default: () => jest.fn(),
}));

jest.mock("@/hooks/react-query/useGetKeyplan", () => ({
  GET_KEY_PLAN: "GET_KEY_PLAN",
}));

jest.mock("@/hooks/react-query/useGetProjects", () => ({
  GET_PROJECTS_QUERY_KEY: "GET_PROJECTS_QUERY_KEY",
}));

jest.mock("@/hooks/react-query/useGetUsers", () => ({
  GET_USERS: "GET_USERS",
}));

jest.mock("@/api/Logger", () => ({
  default: { log: jest.fn(), error: jest.fn(), warn: jest.fn() },
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const UploadStateReader = () => {
  const uploading = useRecoilValue(keyplanUploadState);
  return <Text testID="upload-state">{String(uploading)}</Text>;
};

type CapturedCallbacks = {
  onKeyplanMultiPageWarning: (payload: KeyplanMultiPagePayload) => void;
  onKeyplanCreated: (payload: KeyplanCreatedPayload) => void;
} & Record<string, (payload: any) => void>;

/**
 * Renders WebSocketProvider and returns a getter for the captured callbacks.
 * Callbacks are captured when useAppWebSocket is called during render.
 */
const renderProvider = () => {
  const { useAppWebSocket } = require("@/hooks/useAppWebSocket");
  const { WebSocketProvider } = require("../WebSocketProvider");

  let capturedCallbacks = {} as CapturedCallbacks;
  (useAppWebSocket as jest.Mock).mockImplementation((opts: any) => {
    capturedCallbacks = opts as CapturedCallbacks;
  });

  const utils = render(
    <RecoilRoot>
      <WebSocketProvider />
      <UploadStateReader />
    </RecoilRoot>,
  );

  return { ...utils, getCallbacks: () => capturedCallbacks };
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("WebSocketProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, "alert").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // -------------------------------------------------------------------------
  // onKeyplanMultiPageWarning
  // -------------------------------------------------------------------------
  describe("onKeyplanMultiPageWarning", () => {
    const multiPagePayload: KeyplanMultiPagePayload = {
      user_id: "user-1",
      project: "PROJ",
      filename: "floor.pdf",
      page_count: 3,
      status: "failed",
      error: "Multi-page document detected",
      message:
        "Upload failed. The document has 3 page(s). Please ensure that you upload a single page document.",
      warning: true,
    };

    it("shows Alert.alert with the server message", () => {
      const { getCallbacks } = renderProvider();

      act(() => {
        getCallbacks().onKeyplanMultiPageWarning(multiPagePayload);
      });

      expect(Alert.alert).toHaveBeenCalledWith(
        "Multi-page PDF detected",
        multiPagePayload.message,
        [{ text: "OK" }],
      );
    });

    it("falls back to a generated message when payload.message is empty", () => {
      const { getCallbacks } = renderProvider();

      const emptyMessagePayload: KeyplanMultiPagePayload = {
        ...multiPagePayload,
        message: "",
      };

      act(() => {
        getCallbacks().onKeyplanMultiPageWarning(emptyMessagePayload);
      });

      expect(Alert.alert).toHaveBeenCalledWith(
        "Multi-page PDF detected",
        `"${emptyMessagePayload.filename}" has ${emptyMessagePayload.page_count} pages. Please upload single-page PDFs only.`,
        [{ text: "OK" }],
      );
    });

    it("clears keyplanUploadState after receiving the warning", () => {
      const { getByTestId, getCallbacks } = renderProvider();

      act(() => {
        getCallbacks().onKeyplanMultiPageWarning(multiPagePayload);
      });

      expect(getByTestId("upload-state").props.children).toBe("false");
    });
  });

  // -------------------------------------------------------------------------
  // onKeyplanCreated
  // -------------------------------------------------------------------------
  describe("onKeyplanCreated", () => {
    const createdPayload: KeyplanCreatedPayload = {
      keyplan_id: 42,
      project_id: "PROJ",
      object_key: "keyplans/PROJ/floor.pdf",
      created_at: "2024-01-01T00:00:00Z",
      presigned_url: "https://s3.example.com/floor.pdf",
      level: 0,
      miscellaneous: { filename: "floor.pdf" },
      thumbnail: "https://s3.example.com/thumb.jpg",
      status: "created",
      message: "Keyplan has been created successfully",
    };

    it("clears keyplanUploadState when a keyplan is created", () => {
      const { getByTestId, getCallbacks } = renderProvider();

      act(() => {
        getCallbacks().onKeyplanCreated(createdPayload);
      });

      expect(getByTestId("upload-state").props.children).toBe("false");
    });

    it("does NOT show any Alert on keyplan created", () => {
      const { getCallbacks } = renderProvider();

      act(() => {
        getCallbacks().onKeyplanCreated(createdPayload);
      });

      expect(Alert.alert).not.toHaveBeenCalled();
    });
  });
});
