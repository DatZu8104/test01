import { render, waitFor } from "@testing-library/react-native";
import React from "react";
import { Text } from "react-native";

// Import after mock
import { useRecoilState } from "recoil";
import RouteGuard from "../RouteGuard";

// Mock dependencies
const mockReplace = jest.fn();
const mockGetCredentials = jest.fn();
const mockSetAuth = jest.fn();
const mockSetToken = jest.fn();
const mockUseRootNavigationState = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: jest.fn(),
    back: jest.fn(),
  }),
  useRootNavigationState: () => mockUseRootNavigationState(),
}));

jest.mock("react-native-auth0", () => ({
  useAuth0: () => ({
    getCredentials: mockGetCredentials,
    clearSession: jest.fn(),
    user: null,
  }),
}));

jest.mock("recoil", () => ({
  useRecoilState: jest.fn(),
}));

jest.mock("@/api/axios", () => ({
  setToken: mockSetToken,
}));

jest.mock("@/components/LoadingIndicator", () => {
  const { Text } = require("react-native");
  return function MockLoadingIndicator() {
    return <Text>Loading...</Text>;
  };
});

jest.mock("@/components/ui/center", () => {
  const { View } = require("react-native");
  return {
    Center: ({ children }: { children: React.ReactNode }) => (
      <View>{children}</View>
    ),
  };
});

jest.mock("@/recoil/authAtom", () => ({
  authState: "mockAuthState",
  initialValue: {
    user: null,
    phoneNumber: "",
    token: "",
    refreshToken: "",
    expiresAt: 0,
  },
}));

const mockUseRecoilState = useRecoilState as jest.MockedFunction<
  typeof useRecoilState
>;

const mockInitialValue = {
  user: null,
  phoneNumber: "",
  token: "",
  refreshToken: "",
  expiresAt: 0,
};

describe("RouteGuard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseRootNavigationState.mockReturnValue({ key: "root-navigation-key" });
    mockUseRecoilState.mockReturnValue([mockInitialValue, mockSetAuth]);
  });

  const TestComponent = () => <Text>Protected Content</Text>;

  // ---------- AUTH SUCCESS ----------
  describe("Authentication Success", () => {
    it.skip("renders children when valid token exists", async () => {
      const validAuthState = {
        token: "valid-token",
        refreshToken: "refresh-token",
        user: { sub: "user-123" },
        expiresAt: Date.now() / 1000 + 7200, // 2 hours from now
        phoneNumber: "+1234567890",
      };

      mockUseRecoilState.mockReturnValue([validAuthState, mockSetAuth]);

      // Mock getCredentials to return valid credentials
      mockGetCredentials.mockResolvedValue({
        accessToken: "valid-token",
        refreshToken: "refresh-token",
        user: { sub: "user-123" },
        expiresAt: Date.now() / 1000 + 7200,
      });

      const { getByText, queryByText } = render(
        <RouteGuard>
          <TestComponent />
        </RouteGuard>,
      );

      // Wait for component to handle authentication
      await waitFor(
        () => {
          expect(getByText("Protected Content")).toBeTruthy();
        },
        { timeout: 3000 },
      );

      expect(queryByText("Loading...")).toBeNull();
      expect(mockSetToken).toHaveBeenCalledWith("valid-token");
      expect(mockReplace).not.toHaveBeenCalled();
    });

    it.skip("refreshes tokens when token is expired", async () => {
      const expiredAuthState = {
        token: "expired-token",
        refreshToken: "refresh-token",
        user: { sub: "user-123" },
        expiresAt: Date.now() / 1000 - 3600, // 1 hour ago (expired)
        phoneNumber: "+1234567890",
      };

      const newCredentials = {
        accessToken: "new-token",
        refreshToken: "new-refresh-token",
        user: { sub: "user-123" },
        expiresAt: Date.now() / 1000 + 3600, // 1 hour from now
      };

      // Set initial expired state
      mockUseRecoilState.mockReturnValue([expiredAuthState, mockSetAuth]);

      // Mock getCredentials to return new credentials
      mockGetCredentials.mockResolvedValue(newCredentials);

      const { getByText } = render(
        <RouteGuard>
          <TestComponent />
        </RouteGuard>,
      );

      await waitFor(
        () => {
          expect(getByText("Protected Content")).toBeTruthy();
        },
        { timeout: 3000 },
      );

      expect(mockGetCredentials).toHaveBeenCalled();
      expect(mockSetAuth).toHaveBeenCalledWith({
        token: "new-token",
        refreshToken: "new-refresh-token",
        user: { sub: "user-123" },
        expiresAt: newCredentials.expiresAt,
        phoneNumber: "+1234567890",
      });
      expect(mockSetToken).toHaveBeenCalledWith("new-token");
    });
  });

  // ---------- AUTH FAILURE ----------
  describe("Authentication Failure", () => {
    it("redirects to default fallback route when no auth state", async () => {
      mockUseRecoilState.mockReturnValue([mockInitialValue, mockSetAuth]);
      mockGetCredentials.mockResolvedValue(null);

      const { queryByText } = render(
        <RouteGuard>
          <TestComponent />
        </RouteGuard>,
      );

      await waitFor(
        () => {
          expect(mockReplace).toHaveBeenCalledWith("/(auth)/welcome");
        },
        { timeout: 3000 },
      );

      expect(queryByText("Protected Content")).toBeNull();
      expect(mockSetAuth).toHaveBeenCalledWith(mockInitialValue);
    });

    it("redirects to custom fallback route", async () => {
      mockUseRecoilState.mockReturnValue([mockInitialValue, mockSetAuth]);
      mockGetCredentials.mockResolvedValue(null);

      render(
        <RouteGuard fallbackRoute="/custom-login">
          <TestComponent />
        </RouteGuard>,
      );

      await waitFor(
        () => {
          expect(mockReplace).toHaveBeenCalledWith("/custom-login");
        },
        { timeout: 3000 },
      );
    });

    it("handles Auth0 errors gracefully", async () => {
      mockUseRecoilState.mockReturnValue([mockInitialValue, mockSetAuth]);
      mockGetCredentials.mockRejectedValue(new Error("Auth0 error"));

      const consoleSpy = jest.spyOn(console, "warn").mockImplementation();
      const errorSpy = jest.spyOn(console, "error").mockImplementation();

      render(
        <RouteGuard>
          <TestComponent />
        </RouteGuard>,
      );

      await waitFor(
        () => {
          expect(mockReplace).toHaveBeenCalledWith("/(auth)/welcome");
        },
        { timeout: 3000 },
      );

      expect(consoleSpy).toHaveBeenCalledWith(
        "RouteGuard: Failed to refresh tokens:",
        expect.any(Error),
      );
      expect(mockSetAuth).toHaveBeenCalledWith(mockInitialValue);

      consoleSpy.mockRestore();
      errorSpy.mockRestore();
    });
  });

  // ---------- LOADING ----------
  describe("Loading States", () => {
    it("shows loading indicator by default", async () => {
      mockUseRecoilState.mockReturnValue([mockInitialValue, mockSetAuth]);

      // Mock getCredentials with delay to test loading state
      mockGetCredentials.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve(null), 100)),
      );

      const { getByText } = render(
        <RouteGuard>
          <TestComponent />
        </RouteGuard>,
      );

      // Test loading indicator is displayed
      expect(getByText("Loading...")).toBeTruthy();

      // Wait for redirect to be called
      await waitFor(
        () => {
          expect(mockReplace).toHaveBeenCalled();
        },
        { timeout: 3000 },
      );
    });

    it("does not show loading indicator when showLoading=false", async () => {
      mockUseRecoilState.mockReturnValue([mockInitialValue, mockSetAuth]);
      mockGetCredentials.mockResolvedValue(null);

      const { queryByText } = render(
        <RouteGuard showLoading={false}>
          <TestComponent />
        </RouteGuard>,
      );

      expect(queryByText("Loading...")).toBeNull();

      await waitFor(
        () => {
          expect(mockReplace).toHaveBeenCalled();
        },
        { timeout: 3000 },
      );
    });
  });

  // ---------- CALLBACK ----------
  describe("Callback Functionality", () => {
    it.skip("calls onAuthCheckComplete(true) when authenticated", async () => {
      const onAuthCheckComplete = jest.fn();
      const validAuthState = {
        token: "valid-token",
        refreshToken: "refresh-token",
        user: { sub: "user-123" },
        expiresAt: Date.now() / 1000 + 7200,
        phoneNumber: "+1234567890",
      };

      mockUseRecoilState.mockReturnValue([validAuthState, mockSetAuth]);
      mockGetCredentials.mockResolvedValue({
        accessToken: "valid-token",
        refreshToken: "refresh-token",
        user: { sub: "user-123" },
        expiresAt: Date.now() / 1000 + 7200,
      });

      const { getByText } = render(
        <RouteGuard onAuthCheckComplete={onAuthCheckComplete}>
          <TestComponent />
        </RouteGuard>,
      );

      await waitFor(
        () => {
          expect(getByText("Protected Content")).toBeTruthy();
        },
        { timeout: 3000 },
      );

      // Test callback is called with true
      await waitFor(() => {
        expect(onAuthCheckComplete).toHaveBeenCalledWith(true);
      });
    });

    it("calls onAuthCheckComplete(false) when not authenticated", async () => {
      const onAuthCheckComplete = jest.fn();
      mockUseRecoilState.mockReturnValue([mockInitialValue, mockSetAuth]);
      mockGetCredentials.mockResolvedValue(null);

      render(
        <RouteGuard onAuthCheckComplete={onAuthCheckComplete}>
          <TestComponent />
        </RouteGuard>,
      );

      await waitFor(
        () => {
          expect(onAuthCheckComplete).toHaveBeenCalledWith(false);
        },
        { timeout: 3000 },
      );
    });
  });

  // ---------- TOKEN EXPIRATION ----------
  describe("Token Expiration Logic", () => {
    it("treats token as expired when expiresAt is in the past", async () => {
      const expiredAuthState = {
        token: "expired-token",
        refreshToken: "refresh-token",
        user: { sub: "user-123" },
        expiresAt: Date.now() / 1000 - 600, // 10 minutes ago
        phoneNumber: "+1234567890",
      };

      mockUseRecoilState.mockReturnValue([expiredAuthState, mockSetAuth]);
      mockGetCredentials.mockResolvedValue(null);

      render(
        <RouteGuard>
          <TestComponent />
        </RouteGuard>,
      );

      await waitFor(
        () => {
          expect(mockReplace).toHaveBeenCalledWith("/(auth)/welcome");
        },
        { timeout: 3000 },
      );

      expect(mockGetCredentials).toHaveBeenCalled();
    });

    it("treats token as expired when within 5-min buffer", async () => {
      const soonToExpireAuthState = {
        token: "soon-to-expire-token",
        refreshToken: "refresh-token",
        user: { sub: "user-123" },
        expiresAt: Date.now() / 1000 + 60, // 1 minute from now (within 5-min buffer)
        phoneNumber: "+1234567890",
      };

      mockUseRecoilState.mockReturnValue([soonToExpireAuthState, mockSetAuth]);
      mockGetCredentials.mockResolvedValue(null);

      render(
        <RouteGuard>
          <TestComponent />
        </RouteGuard>,
      );

      await waitFor(
        () => {
          expect(mockGetCredentials).toHaveBeenCalled();
        },
        { timeout: 3000 },
      );
    });
  });
});
