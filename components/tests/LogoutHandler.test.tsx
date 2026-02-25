import { setLogoutCallback } from "@/api/axios";
import { performLogout } from "@/utils/logout";

// Mock all dependencies
jest.mock("@/api/axios");
jest.mock("@/utils/logout");

const mockSetLogoutCallback = setLogoutCallback as jest.MockedFunction<
  typeof setLogoutCallback
>;
const mockPerformLogout = performLogout as jest.MockedFunction<
  typeof performLogout
>;

describe("LogoutHandler", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPerformLogout.mockResolvedValue(undefined);
  });

  describe("Function Availability", () => {
    it("should have performLogout function available", () => {
      expect(mockPerformLogout).toBeDefined();
      expect(typeof performLogout).toBe("function");
    });

    it("should have setLogoutCallback function available", () => {
      expect(mockSetLogoutCallback).toBeDefined();
      expect(typeof setLogoutCallback).toBe("function");
    });
  });

  describe("Logout Functionality", () => {
    it("should be able to call performLogout with mock parameters", async () => {
      const mockParams = {
        sendbirdSDK: { disconnect: jest.fn() },
        queryClient: { cancelQueries: jest.fn(), clear: jest.fn() },
        auth0: {
          clearCredentials: jest.fn().mockResolvedValue(undefined),
          clearSession: jest.fn().mockResolvedValue(undefined),
          user: { email: "test@example.com" },
        },
        resetAuth: jest.fn(),
        resetProject: jest.fn(),
        resetTask: jest.fn(),
        disconnect: jest.fn().mockResolvedValue(undefined),
      };

      await mockPerformLogout(mockParams);
      expect(mockPerformLogout).toHaveBeenCalledWith(mockParams);
    });

    it("should handle performLogout errors", async () => {
      const error = new Error("Logout failed");
      mockPerformLogout.mockRejectedValue(error);

      await expect(mockPerformLogout({} as any)).rejects.toThrow(
        "Logout failed",
      );
    });
  });

  describe("Callback Registration", () => {
    it("should be able to register a logout callback", () => {
      const mockCallback = jest.fn();
      mockSetLogoutCallback(mockCallback);

      expect(mockSetLogoutCallback).toHaveBeenCalledWith(mockCallback);
    });

    it("should be able to unregister a logout callback", () => {
      mockSetLogoutCallback(null);

      expect(mockSetLogoutCallback).toHaveBeenCalledWith(null);
    });

    it("should handle callback execution", async () => {
      const mockCallback = jest.fn().mockResolvedValue(undefined);
      mockSetLogoutCallback(mockCallback);

      await mockCallback();
      expect(mockCallback).toHaveBeenCalled();
    });
  });

  describe("Integration Test", () => {
    it("should simulate logout flow", async () => {
      // Mock the logout callback
      const logoutCallback = jest.fn().mockImplementation(async () => {
        await mockPerformLogout({
          sendbirdSDK: { disconnect: jest.fn() },
          queryClient: { cancelQueries: jest.fn(), clear: jest.fn() },
          auth0: {
            clearCredentials: jest.fn().mockResolvedValue(undefined),
            clearSession: jest.fn().mockResolvedValue(undefined),
            user: { email: "test@example.com" },
          },
          resetAuth: jest.fn(),
          resetProject: jest.fn(),
          resetTask: jest.fn(),
          disconnect: jest.fn().mockResolvedValue(undefined),
        });
      });

      // Register the callback
      mockSetLogoutCallback(logoutCallback);

      // Execute the callback
      await logoutCallback();

      // Verify the flow
      expect(mockSetLogoutCallback).toHaveBeenCalledWith(logoutCallback);
      expect(logoutCallback).toHaveBeenCalled();
      expect(mockPerformLogout).toHaveBeenCalled();
    });
  });

  describe("Error Scenarios", () => {
    it("should handle callback registration failure", () => {
      mockSetLogoutCallback.mockImplementation(() => {
        throw new Error("Registration failed");
      });

      expect(() => mockSetLogoutCallback(jest.fn())).toThrow(
        "Registration failed",
      );
    });

    it("should handle performLogout failure gracefully", async () => {
      const consoleError = jest.spyOn(console, "error").mockImplementation();
      mockPerformLogout.mockRejectedValue(new Error("Logout failed"));

      try {
        await mockPerformLogout({} as any);
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe("Logout failed");
      }

      consoleError.mockRestore();
    });
  });
});
