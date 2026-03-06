import { setToken } from "@/api/axios";
import { deleteUserPushToken } from "@/api/user_push_token";
import type { SendbirdChatSDK } from "@sendbird/uikit-utils";
import type { QueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { performLogout, type LogoutParams } from "../logout";

// Mock all dependencies
jest.mock("@/api/axios");
jest.mock("@/api/user_push_token");
jest.mock("expo-constants");
jest.mock("expo-notifications");
jest.mock("react-native/Libraries/Utilities/Platform", () => ({
  OS: "ios",
  select: jest.fn(),
}));

// Mock app Logger
jest.mock("@/api/Logger", () => ({
  __esModule: true,
  default: {
    error: jest.fn((message: string, error: unknown) => {
      console.error(message, error);
    }),
  },
  withSentryLog: jest.fn((callback) => callback),
}));

// Mock Sendbird Logger
jest.mock("@sendbird/uikit-utils", () => ({
  ...jest.requireActual("@sendbird/uikit-utils"),
  Logger: {
    error: jest.fn((message: string, error: any) => {
      console.error("[UIKit]", "00~ performLogout ~ error:", error);
    }),
  },
}));

const mockSetToken = setToken as jest.MockedFunction<typeof setToken>;
const mockDeleteUserPushToken = deleteUserPushToken as jest.MockedFunction<
  typeof deleteUserPushToken
>;

describe("performLogout", () => {
  let mockParams: LogoutParams;
  let mockSendbirdSDK: jest.Mocked<SendbirdChatSDK>;
  let mockQueryClient: jest.Mocked<QueryClient>;

  beforeEach(() => {
    jest.clearAllMocks();
    console.warn = jest.fn();
    console.error = jest.fn();

    // Mock Sendbird SDK
    mockSendbirdSDK = {
      disconnect: jest.fn().mockResolvedValue(undefined),
      clearCachedData: jest.fn().mockResolvedValue(undefined),
      unregisterAPNSPushTokenAllForCurrentUser: jest
        .fn()
        .mockResolvedValue(undefined),
      unregisterFCMPushTokenAllForCurrentUser: jest
        .fn()
        .mockResolvedValue(undefined),
    } as any;

    // Mock Query Client
    mockQueryClient = {
      cancelQueries: jest.fn(),
      clear: jest.fn(),
    } as any;

    // Mock Auth0
    const mockAuth0 = {
      clearCredentials: jest.fn().mockResolvedValue(undefined),
      clearSession: jest.fn().mockResolvedValue(undefined),
      user: { email: "test@example.com" },
    };

    // Mock reset functions
    const mockResetAuth = jest.fn();
    const mockResetProject = jest.fn();
    const mockResetTask = jest.fn();
    const mockDisconnect = jest.fn().mockResolvedValue(undefined);

    mockParams = {
      sendbirdSDK: mockSendbirdSDK,
      queryClient: mockQueryClient,
      auth0: mockAuth0,
      resetAuth: mockResetAuth,
      resetProject: mockResetProject,
      resetTask: mockResetTask,
      disconnect: mockDisconnect,
    };

    // Mock Constants
    (Constants as any).expoConfig = {
      extra: {
        eas: {
          projectId: "test-project-id",
        },
      },
    };

    // Mock Notifications
    (Notifications.getExpoPushTokenAsync as jest.Mock).mockResolvedValue({
      data: "ExponentPushToken[test-token]",
    });

    // Mock Platform
    Object.defineProperty(Platform, "OS", {
      get: jest.fn(() => "ios"),
      configurable: true,
    });
  });

  describe("Happy Path", () => {
    it("should successfully perform all logout steps", async () => {
      await performLogout(mockParams);

      // Verify push token deletion
      expect(Notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({
        projectId: "test-project-id",
      });
      expect(mockDeleteUserPushToken).toHaveBeenCalledWith(
        "ExponentPushToken[test-token]",
      );

      // Verify Sendbird disconnect
      expect(mockParams.disconnect).toHaveBeenCalled();

      // Verify iOS push token unregistration
      expect(
        mockSendbirdSDK.unregisterAPNSPushTokenAllForCurrentUser,
      ).toHaveBeenCalled();

      // Verify Sendbird SDK disconnect and cache clear
      expect(mockSendbirdSDK.disconnect).toHaveBeenCalled();
      expect(mockSendbirdSDK.clearCachedData).toHaveBeenCalled();

      // Verify Recoil state resets
      expect(mockParams.resetAuth).toHaveBeenCalled();
      expect(mockParams.resetProject).toHaveBeenCalled();
      expect(mockParams.resetTask).toHaveBeenCalled();

      // Verify axios token cleared
      expect(mockSetToken).toHaveBeenCalledWith(null);

      // Verify React Query cache cleared
      expect(mockQueryClient.cancelQueries).toHaveBeenCalled();
      expect(mockQueryClient.clear).toHaveBeenCalled();

      // Verify Auth0 session and credentials cleared
      expect(mockParams.auth0.clearSession).toHaveBeenCalled();
      expect(mockParams.auth0.clearCredentials).toHaveBeenCalled();
    });

    it("should unregister FCM push token on Android", async () => {
      Object.defineProperty(Platform, "OS", {
        get: jest.fn(() => "android"),
        configurable: true,
      });

      await performLogout(mockParams);

      expect(
        mockSendbirdSDK.unregisterFCMPushTokenAllForCurrentUser,
      ).toHaveBeenCalled();
      expect(
        mockSendbirdSDK.unregisterAPNSPushTokenAllForCurrentUser,
      ).not.toHaveBeenCalled();
    });

    it("should skip clearSession when user email is not present", async () => {
      mockParams.auth0.user = null;

      await performLogout(mockParams);

      expect(mockParams.auth0.clearSession).not.toHaveBeenCalled();
      expect(mockParams.auth0.clearCredentials).toHaveBeenCalled();
    });
  });

  describe("Error Handling", () => {
    it("should continue logout even if push token deletion fails", async () => {
      mockDeleteUserPushToken.mockRejectedValue(
        new Error("Failed to delete push token"),
      );

      await performLogout(mockParams);

      expect(console.warn).toHaveBeenCalledWith(
        "Failed to delete push token:",
        expect.any(Error),
      );

      // Verify other steps still executed
      expect(mockParams.disconnect).toHaveBeenCalled();
      expect(mockSendbirdSDK.disconnect).toHaveBeenCalled();
    });

    it("should continue logout even if Sendbird disconnect fails", async () => {
      (mockParams.disconnect as jest.Mock).mockRejectedValue(
        new Error("Sendbird disconnect failed"),
      );

      await performLogout(mockParams);

      expect(console.error).toHaveBeenCalledWith(
        "Failed to disconnect from Sendbird",
        expect.any(Error),
      );

      // Verify execution continued despite error
      expect(mockParams.disconnect).toHaveBeenCalled();
    });

    it("should continue logout even if Sendbird SDK operations fail", async () => {
      mockSendbirdSDK.disconnect.mockRejectedValue(
        new Error("SDK disconnect failed"),
      );

      await performLogout(mockParams);

      expect(console.error).toHaveBeenCalledWith(
        "Failed to disconnect Sendbird SDK",
        expect.any(Error),
      );
    });

    it("should continue logout even if Auth0 clearSession fails", async () => {
      (mockParams.auth0.clearSession as jest.Mock).mockRejectedValue(
        new Error("Clear session failed"),
      );

      await performLogout(mockParams);

      expect(console.error).toHaveBeenCalledWith(
        "Failed to clear Auth0 session",
        expect.any(Error),
      );
    });

    it("should handle missing push token gracefully", async () => {
      (Notifications.getExpoPushTokenAsync as jest.Mock).mockRejectedValue(
        new Error("No push token"),
      );

      await performLogout(mockParams);

      expect(console.warn).toHaveBeenCalledWith(
        "Failed to delete push token:",
        expect.any(Error),
      );

      // Verify other steps still executed
      expect(mockParams.disconnect).toHaveBeenCalled();
    });
  });

  describe("Edge Cases", () => {
    it("should skip push token deletion when projectId is not available", async () => {
      (Constants as any).expoConfig = null;
      (Constants as any).easConfig = null;

      await performLogout(mockParams);

      expect(Notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
      expect(mockDeleteUserPushToken).not.toHaveBeenCalled();

      // Verify other steps still executed
      expect(mockParams.disconnect).toHaveBeenCalled();
      expect(mockSendbirdSDK.disconnect).toHaveBeenCalled();
    });

    it("should use easConfig projectId as fallback", async () => {
      (Constants as any).expoConfig = null;
      (Constants as any).easConfig = {
        projectId: "fallback-project-id",
      };

      await performLogout(mockParams);

      expect(Notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({
        projectId: "fallback-project-id",
      });
    });

    it("should handle user object without email", async () => {
      mockParams.auth0.user = { email: undefined } as any;

      await performLogout(mockParams);

      expect(mockParams.auth0.clearSession).not.toHaveBeenCalled();
      expect(mockParams.auth0.clearCredentials).toHaveBeenCalled();
    });

    it("should not unregister push tokens on unsupported platforms", async () => {
      Object.defineProperty(Platform, "OS", {
        get: jest.fn(() => "web"),
        configurable: true,
      });

      await performLogout(mockParams);

      expect(
        mockSendbirdSDK.unregisterAPNSPushTokenAllForCurrentUser,
      ).not.toHaveBeenCalled();
      expect(
        mockSendbirdSDK.unregisterFCMPushTokenAllForCurrentUser,
      ).not.toHaveBeenCalled();
    });
  });

  describe("Execution Order", () => {
    it("should execute cleanup steps in correct order", async () => {
      const executionOrder: string[] = [];

      mockDeleteUserPushToken.mockImplementation(async () => {
        executionOrder.push("deleteUserPushToken");
      });
      (mockParams.disconnect as jest.Mock).mockImplementation(async () => {
        executionOrder.push("disconnect");
      });
      mockSendbirdSDK.disconnect.mockImplementation(async () => {
        executionOrder.push("sendbirdDisconnect");
      });
      mockSendbirdSDK.clearCachedData.mockImplementation(async () => {
        executionOrder.push("clearCachedData");
      });
      (mockParams.resetAuth as jest.Mock).mockImplementation(() => {
        executionOrder.push("resetAuth");
      });
      mockSetToken.mockImplementation(() => {
        executionOrder.push("setToken");
      });
      mockQueryClient.clear.mockImplementation(() => {
        executionOrder.push("clearQueryCache");
      });
      (mockParams.auth0.clearCredentials as jest.Mock).mockImplementation(
        async () => {
          executionOrder.push("clearCredentials");
        },
      );

      await performLogout(mockParams);

      expect(executionOrder).toEqual([
        "deleteUserPushToken",
        "disconnect",
        "sendbirdDisconnect",
        "clearCachedData",
        "resetAuth",
        "setToken",
        "clearQueryCache",
        "clearCredentials",
      ]);
    });
  });
});
