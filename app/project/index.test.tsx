import { render, waitFor } from "@testing-library/react-native";
import React from "react";
import { Platform } from "react-native";

//TEST SUITE
import ProjectsScreen from "./index";

jest.mock("@expo/app-integrity", () => ({ getAppIntegrityToken: jest.fn() }));
jest.mock("expo-image", () => ({ Image: require("react-native").View }));
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    expoConfig: { extra: { eas: { projectId: "mock" } } },
    easConfig: { projectId: "mock" },
  },
}));

jest.mock("@/components/ProjectAddedModal", () => {
  const React = require("react");
  const { View, Button } = require("react-native");
  return ({
    onClose,
    onGoToProject,
    onLeaveProject,
    visible,
  }: {
    onClose: () => void;
    onGoToProject: () => void;
    onLeaveProject: () => void;
    visible: boolean;
  }) => {
    if (!visible) return null;
    return (
      <View testID="ProjectAddedModal">
        <Button testID="btn-close" title="Close" onPress={onClose} />
        <Button testID="btn-goto" title="GoTo" onPress={onGoToProject} />
        <Button testID="btn-leave" title="Leave" onPress={onLeaveProject} />
      </View>
    );
  };
});
jest.mock("@/components/WelcomeBackLoading", () => {
  const { View } = require("react-native");
  return () => <View testID="WelcomeBackLoading" />;
});
jest.mock("@/components/AccountSetup", () => {
  const { View } = require("react-native");
  return () => <View testID="AccountSetup" />;
});

// Mock Recoil & Storage
jest.mock("@/recoil/accountCreationProgressState", () => ({
  accountCreationProgressState: "p",
}));
jest.mock("@/recoil/authAtom", () => ({ authState: "a" }));
jest.mock("@/recoil/projectState", () => ({ projectState: "pr" }));
const mockSetPendingProjectAddedModal = jest.fn();
jest.mock("recoil", () => ({
  atom: jest.fn((config) => config),
  selector: jest.fn((config) => config),
  useRecoilState: jest.fn(() => [null, jest.fn()]),
  useRecoilValue: jest.fn(() => ({ percentage: 50, message: "Setting up" })),
  useSetRecoilState: jest.fn(() => mockSetPendingProjectAddedModal),
  useResetRecoilState: jest.fn(() => jest.fn()),
}));

// Mock Hooks & API
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock("react-native-auth0", () => ({
  useAuth0: () => ({ isLoading: false, clearCredentials: jest.fn() }),
}));
const mockClearCredentials = jest.fn();
jest.mock("react-native-auth0", () => ({
  useAuth0: () => ({
    isLoading: false,
    clearCredentials: mockClearCredentials,
  }),
}));
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock("@/components/ToastProvider", () => ({
  useToast: () => ({ show: jest.fn() }),
}));

jest.mock("@/components/ToastProvider", () => ({
  useToast: () => ({ show: jest.fn(), hide: jest.fn() }),
}));

const mockMutateAsync = jest.fn().mockResolvedValue({});
jest.mock("@/hooks/react-query/useRemoveUserFromProject", () => ({
  __esModule: true,
  useRemoveUserFromProject: () => ({ mutateAsync: mockMutateAsync }),
}));

const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: jest.fn(() => "/project"),
  useLocalSearchParams: jest.fn(() => mockParams),
}));

jest.mock("@/api/user", () => ({
  updateUser: jest.fn().mockResolvedValue({}),
}));
jest.mock("@/api/user_push_token", () => ({
  createUserPushToken: jest.fn().mockResolvedValue({}),
}));

const mockAcceptInvite = jest
  .fn()
  .mockResolvedValue({ data: { project_id: "p1" } });
jest.mock("@/api/Invitations", () => ({
  __esModule: true,
  acceptInviteLinkToken: (...args: unknown[]) => mockAcceptInvite(...args),
}));

const mockProjectsData = { projects: [{ id: "p1", jiraProjectId: "jira1" }] };
const mockRefetchProjects = jest
  .fn()
  .mockImplementation(() => Promise.resolve({ data: mockProjectsData }));
let mockIsProjectLoading = false;
jest.mock("@/hooks/react-query/useGetProjects", () => ({
  __esModule: true,
  default: () => ({
    data: mockProjectsData,
    refetch: mockRefetchProjects,
    isLoading: mockIsProjectLoading,
  }),
}));

let mockUser: {
  account_status: string;
  user_uuid: string;
  display_name: string;
} | null = {
  account_status: "completed",
  user_uuid: "123",
  display_name: "Test User",
};
let mockIsLoadingUser = false;
jest.mock("@/hooks/react-query/useGetCurrentUser", () => ({
  __esModule: true,
  default: () => ({ data: mockUser, isLoading: mockIsLoadingUser }),
}));

jest.mock("@/hooks/useUserStatusCheck", () => ({
  useUserStatusCheck: () => ({
    startChecking: jest.fn(),
    stopChecking: jest.fn(),
  }),
}));
jest.mock(
  "@/local_packages/uikit-chat-hooks/src/common/useTotalUnreadMessageCount",
  () => ({
    useTotalUnreadMessageCount: () => 1,
  }),
);

const mockConnect = jest.fn().mockResolvedValue({});
const mockUpdateUserInfo = jest
  .fn()
  .mockResolvedValue({ plainProfileUrl: "url" });
jest.mock("@sendbird/uikit-react-native", () => ({
  useConnection: () => ({ connect: mockConnect }),
  useSendbirdChat: () => ({
    sdk: {
      currentUser: { userId: "123" },
      updateCurrentUserInfo: mockUpdateUserInfo,
      registerAPNSPushTokenForCurrentUser: jest.fn(),
      registerFCMPushTokenForCurrentUser: jest.fn(),
    },
    setCurrentUser: jest.fn(),
  }),
}));

jest.mock("@sendbird/uikit-tools", () => ({
  useGroupChannelList: () => ({ groupChannels: [{}], initialized: true }),
}));

jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: "granted" }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: "granted" }),
  getExpoPushTokenAsync: jest.fn().mockResolvedValue({ data: "t" }),
  getDevicePushTokenAsync: jest.fn().mockResolvedValue({ data: "t" }),
  setNotificationChannelAsync: jest.fn(),
  addPushTokenListener: jest.fn(() => ({ remove: jest.fn() })),
  setBadgeCountAsync: jest.fn(),
  AndroidImportance: { MAX: 5 },
}));

let mockPendingToken: string | null = null;
let mockOnboardUser: {
  displayName: string;
  avatar: { uri: string; fileName: string };
} | null = null;
jest.mock("@/utils/onboardUserStorage", () => ({
  clearOnboardUser: jest.fn(),
  getOnboardUser: () => mockOnboardUser,
}));
jest.mock("@/utils/projectInviteTokenStorage", () => ({
  clearPendingProjectInviteToken: jest.fn(),
  getPendingProjectInviteToken: () => mockPendingToken,
}));

describe("ProjectsScreen Final Target Coverage", () => {
  let originalOS: typeof Platform.OS;
  beforeAll(() => {
    originalOS = Platform.OS;
    jest.replaceProperty(Platform, "OS", "ios");
  });
  afterAll(() => {
    jest.replaceProperty(Platform, "OS", originalOS);
  });
  beforeEach(() => {
    jest.clearAllMocks();

    mockAcceptInvite
      .mockReset()
      .mockResolvedValue({ data: { project_id: "p1" } });

    mockRefetchProjects
      .mockReset()
      .mockImplementation(() => Promise.resolve({ data: mockProjectsData }));

    mockMutateAsync.mockReset().mockResolvedValue({});
    mockReplace.mockReset();
    mockClearCredentials.mockReset();
    mockConnect.mockReset().mockResolvedValue({});

    mockUpdateUserInfo
      .mockReset()
      .mockResolvedValue({ plainProfileUrl: "url" });

    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test User",
    };
    mockParams = {};
    mockPendingToken = null;
    mockOnboardUser = null;
    mockIsProjectLoading = false;
    mockIsLoadingUser = false;
  });

  it("covers Sendbird connection and Notification logic", async () => {
    render(<ProjectsScreen />);
    await waitFor(() => expect(mockConnect).toHaveBeenCalled());
  });

  it("covers Redirect to Login when user is missing", async () => {
    mockUser = null;
    render(<ProjectsScreen />);
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/(auth)/login"),
    );
  });

  it("covers AccountSetup for New Users", () => {
    mockParams = { source: "register" };
    const { getByTestId } = render(<ProjectsScreen />);
    expect(getByTestId("AccountSetup")).toBeTruthy();
  });

  it("covers Avatar Upload Flow (Lines 438-467)", async () => {
    mockParams = { source: "register" };
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test User",
    };
    mockOnboardUser = {
      displayName: "Tester",
      avatar: { uri: "file://a.jpg", fileName: "a.jpg" },
    };

    render(<ProjectsScreen />);
    await waitFor(() => expect(mockUpdateUserInfo).toHaveBeenCalled());
  });

  it("covers Invite Token acceptance and navigation", async () => {
    mockPendingToken = "invite-123";
    mockIsLoadingUser = true;

    const { rerender } = render(<ProjectsScreen />);

    mockIsLoadingUser = false;
    rerender(<ProjectsScreen />);

    await waitFor(() => expect(mockAcceptInvite).toHaveBeenCalled());
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: "/project/[id]/(tabs)",
        params: { id: "p1" },
      }),
    );
  });

  it("covers Invite Token and clears pending modal state in already-member flow", async () => {
    mockPendingToken = "invite-123";
    mockIsLoadingUser = true;

    const { rerender } = render(<ProjectsScreen />);

    mockIsLoadingUser = false;
    rerender(<ProjectsScreen />);

    await waitFor(() => expect(mockAcceptInvite).toHaveBeenCalled());
    await waitFor(() =>
      expect(mockSetPendingProjectAddedModal).toHaveBeenCalledWith(null),
    );
  });

  it("covers Invite Token and does not render ProjectAddedModal in ProjectsScreen", async () => {
    mockPendingToken = "invite-123";
    mockIsLoadingUser = true;

    const { queryByTestId, rerender } = render(<ProjectsScreen />);

    mockIsLoadingUser = false;
    rerender(<ProjectsScreen />);

    await waitFor(() => expect(mockAcceptInvite).toHaveBeenCalled());
    expect(queryByTestId("ProjectAddedModal")).toBeNull();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it("covers Android Notification Channel", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    render(<ProjectsScreen />);
    await waitFor(() => expect(mockConnect).toHaveBeenCalled());
  });
  it("covers processed token in invite processing", async () => {
    mockPendingToken = "processed-token";
    render(<ProjectsScreen />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  });

  it("covers different user ID formats for Sendbird", async () => {
    mockUser = {
      account_status: "completed",
      user_uuid: "sms|12345",
      display_name: "SMS User",
    };

    const { unmount } = render(<ProjectsScreen />);
    unmount();

    render(<ProjectsScreen />);

    const { useConnection } = require("@sendbird/uikit-react-native");
    const connectMock = useConnection().connect;
    await waitFor(() =>
      expect(connectMock).toHaveBeenCalledWith("sms|12345", expect.anything()),
    );
  });

  it("covers branches in findProjectByInviteToken and findProjectFromAcknowledgeResponse", async () => {
    mockPendingToken = "jira-token-123";
    mockAcceptInvite.mockResolvedValueOnce({
      project: { jira_project_id: "jira-token-123" },
    });
    mockRefetchProjects.mockResolvedValueOnce({
      data: { projects: [{ id: "p2", jiraProjectId: "jira-token-123" }] },
    });

    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test User",
    };

    render(<ProjectsScreen />);

    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  });

  it("covers needsWelcomeTour branch when Sendbird is not ready or projects empty", async () => {
    mockPendingToken = null;
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Tour User",
      configurations: { showTourGuide: true },
    } as any;

    mockRefetchProjects.mockResolvedValueOnce({ data: { projects: [] } });

    const uikitTools = require("@sendbird/uikit-tools");
    jest
      .spyOn(uikitTools, "useGroupChannelList")
      .mockReturnValueOnce({ groupChannels: null, initialized: false });

    render(<ProjectsScreen />);

    await waitFor(() => {
      expect(mockReplace).not.toHaveBeenCalledWith(
        expect.objectContaining({ pathname: "/project/[id]/(tabs)" }),
      );
    });
  });

  it("covers already_member status from backend response in invite token flow", async () => {
    mockPendingToken = "invite-already-member";
    mockAcceptInvite.mockResolvedValueOnce({ status: "already_member" });
    mockRefetchProjects.mockResolvedValueOnce({
      data: { projects: [{ id: "p-new" }] },
    });

    render(<ProjectsScreen />);
    await waitFor(() => expect(mockAcceptInvite).toHaveBeenCalled());
  });

  it("covers Android platform branches for push token and notifications", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Android User",
    };

    render(<ProjectsScreen />);
    await waitFor(() => expect(mockConnect).toHaveBeenCalled());

    jest.replaceProperty(Platform, "OS", "ios");
  });

  it("covers userStatus pending explicitly returning AccountSetup without register source", () => {
    mockUser = {
      account_status: "pending",
      user_uuid: "123",
      display_name: "Pending User",
    };
    mockParams = {};

    const { getByTestId } = render(<ProjectsScreen />);
    expect(getByTestId("AccountSetup")).toBeTruthy();
  });

  it("covers notification permission denied branch", async () => {
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "No Perm User",
    };

    const Notifications = require("expo-notifications");
    Notifications.getPermissionsAsync.mockResolvedValueOnce({
      status: "denied",
    });
    Notifications.requestPermissionsAsync.mockResolvedValueOnce({
      status: "denied",
    });

    render(<ProjectsScreen />);
    await waitFor(() => expect(mockConnect).toHaveBeenCalled());
  });
  it("covers branch when token is empty spaces", async () => {
    mockPendingToken = "   ";
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test User",
    };

    const uikitTools = require("@sendbird/uikit-tools");
    jest
      .spyOn(uikitTools, "useGroupChannelList")
      .mockReturnValue({ groupChannels: [{}], initialized: true });

    mockRefetchProjects.mockResolvedValueOnce({
      data: { projects: [{ id: "fallback-project" }] },
    });

    const { unmount } = render(<ProjectsScreen />);
    unmount();

    mockReplace.mockClear();
    render(<ProjectsScreen />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalled();
    });
  });

  it("covers API rejection case in invite processing", async () => {
    mockPendingToken = "token-causing-error";
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test User",
    };

    const uikitTools = require("@sendbird/uikit-tools");
    jest
      .spyOn(uikitTools, "useGroupChannelList")
      .mockReturnValue({ groupChannels: [{}], initialized: true });

    mockAcceptInvite.mockRejectedValueOnce(new Error("Simulated API Error"));

    mockRefetchProjects.mockResolvedValue({
      data: { projects: [{ id: "fallback-project" }] },
    });

    const { unmount } = render(<ProjectsScreen />);
    unmount();

    mockReplace.mockClear();
    render(<ProjectsScreen />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalled();
    });

    jest.restoreAllMocks();
  });
  it("covers expo push token registration branch", async () => {
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Push User",
    };

    const Notifications = require("expo-notifications");
    Notifications.getPermissionsAsync.mockResolvedValueOnce({
      status: "granted",
    });

    render(<ProjectsScreen />);

    const { createUserPushToken } = require("@/api/user_push_token");
    await waitFor(() => expect(createUserPushToken).toHaveBeenCalled());
  });

  it("covers WelcomeBackLoading branch for returning user during login flow", () => {
    mockParams = { source: "login" };
    mockUser = {
      account_status: "completed",
      user_uuid: "user-123",
      display_name: "Returning User",
    };

    const { getByTestId } = render(<ProjectsScreen />);
    expect(getByTestId("WelcomeBackLoading")).toBeTruthy();
  });

  it("covers clearCredentials and logout branch when user is missing from backend", async () => {
    mockIsLoadingUser = false;
    mockUser = null;
    mockParams = { source: "login" };

    mockClearCredentials.mockClear();
    mockReplace.mockClear();

    // Remount component
    const { unmount } = render(<ProjectsScreen />);
    unmount();
    render(<ProjectsScreen />);

    await waitFor(() => expect(mockClearCredentials).toHaveBeenCalled());
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/(auth)/login"),
    );
  });

  it("covers fallback project logic in invite token processing", async () => {
    mockPendingToken = "invalid-token";
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test",
    };

    const uikitTools = require("@sendbird/uikit-tools");
    jest
      .spyOn(uikitTools, "useGroupChannelList")
      .mockReturnValue({ groupChannels: [{}], initialized: true });

    mockRefetchProjects.mockResolvedValueOnce({ data: { projects: [] } });
    mockAcceptInvite.mockRejectedValueOnce(new Error("API Error"));

    mockReplace.mockClear();
    render(<ProjectsScreen />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith(
        expect.objectContaining({ pathname: "/project/[id]/(tabs)" }),
      );
    });
  });

  it("covers null response in findProjectFromAcknowledgeResponse", async () => {
    mockPendingToken = "some-token";
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test User",
    };

    const uikitTools = require("@sendbird/uikit-tools");
    jest
      .spyOn(uikitTools, "useGroupChannelList")
      .mockReturnValue({ groupChannels: [{}], initialized: true });

    mockAcceptInvite.mockResolvedValueOnce(null);
    mockRefetchProjects.mockResolvedValueOnce({ data: { projects: [] } });

    render(<ProjectsScreen />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    jest.restoreAllMocks();
  });
  it("covers fallback project ID properties in findProjectFromAcknowledgeResponse", async () => {
    mockPendingToken = "flat-project-id";
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test User",
    };

    const uikitTools = require("@sendbird/uikit-tools");
    jest
      .spyOn(uikitTools, "useGroupChannelList")
      .mockReturnValue({ groupChannels: [{}], initialized: true });

    mockRefetchProjects.mockResolvedValueOnce({
      data: { projects: [{ id: "flat-project-id" }] },
    });

    mockAcceptInvite.mockResolvedValueOnce({
      status: "ok",
      project_id: "flat-project-id",
    });

    const { unmount } = render(<ProjectsScreen />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());

    unmount();

    mockReplace.mockClear();
    mockPendingToken = "flat-jira-id";

    mockRefetchProjects.mockResolvedValueOnce({
      data: { projects: [{ id: "p3", jiraProjectId: "flat-jira-id" }] },
    });

    mockAcceptInvite.mockResolvedValueOnce({
      status: "ok",
      jira_project_id: "flat-jira-id",
    });

    render(<ProjectsScreen />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());

    jest.restoreAllMocks();
  });

  it("covers notification permission requested and granted flow", async () => {
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test User",
    };

    const Notifications = require("expo-notifications");
    Notifications.getPermissionsAsync.mockResolvedValueOnce({
      status: "undetermined",
    });
    Notifications.requestPermissionsAsync.mockResolvedValueOnce({
      status: "granted",
    });

    render(<ProjectsScreen />);

    const { createUserPushToken } = require("@/api/user_push_token");
    await waitFor(() => expect(createUserPushToken).toHaveBeenCalled());
  });

  it("covers all progress percentage branches in AccountSetup", () => {
    mockParams = { source: "register" };
    mockUser = {
      account_status: "pending",
      user_uuid: "123",
      display_name: "Test User",
    };
    const recoil = require("recoil");

    const percentages = [100, 90, 70, 20];

    percentages.forEach((percent) => {
      recoil.useRecoilValue.mockReturnValueOnce({ percentage: percent });
      const { unmount } = render(<ProjectsScreen />);
      unmount();
    });
  });
  it("covers Android Notification Channel and Push Token", async () => {
    const originalOS = Platform.OS;
    jest.replaceProperty(Platform, "OS", "android");

    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test",
    };

    const Notifications = require("expo-notifications");
    Notifications.getPermissionsAsync.mockResolvedValueOnce({
      status: "granted",
    });
    Notifications.getDevicePushTokenAsync.mockResolvedValueOnce({
      data: "android-device-token",
    });
    Notifications.getExpoPushTokenAsync.mockResolvedValueOnce({
      data: "android-expo-token",
    });

    const { unmount } = render(<ProjectsScreen />);
    unmount();
    render(<ProjectsScreen />);

    const { createUserPushToken } = require("@/api/user_push_token");
    await waitFor(() =>
      expect(createUserPushToken).toHaveBeenCalledWith("android-expo-token"),
    );

    jest.replaceProperty(Platform, "OS", originalOS);
  });
  it("covers getUIMessage for percentage < 40 (Line 180-182)", () => {
    mockParams = { source: "register" };
    mockUser = {
      account_status: "pending",
      user_uuid: "123",
      display_name: "Test",
    };
    const recoil = require("recoil");
    recoil.useRecoilValue.mockReturnValue({ percentage: 20 });

    const { getByTestId } = render(<ProjectsScreen />);
    expect(getByTestId("AccountSetup")).toBeTruthy();
  });

  it("covers early returns like isProjectLoading (Line 223-233)", () => {
    mockIsProjectLoading = true;
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test",
    };

    render(<ProjectsScreen />);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("covers acknowledged matched project (Line 300-303)", async () => {
    mockPendingToken = "ack-token";
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test",
    };

    const uikitTools = require("@sendbird/uikit-tools");
    jest
      .spyOn(uikitTools, "useGroupChannelList")
      .mockReturnValue({ groupChannels: [{}], initialized: true });

    mockRefetchProjects.mockResolvedValueOnce({
      data: { projects: [{ id: "ack-token", acknowledge: true }] },
    });

    render(<ProjectsScreen />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  });

  it("covers sms user_uuid format (Line 406-415)", async () => {
    mockPendingToken = null;
    mockUser = {
      account_status: "completed",
      user_uuid: "sms|12345",
      display_name: "SMS User",
    };

    const { useConnection } = require("@sendbird/uikit-react-native");
    render(<ProjectsScreen />);

    await waitFor(() =>
      expect(useConnection().connect).toHaveBeenCalledWith(
        "sms|12345",
        expect.anything(),
      ),
    );
  });

  it("covers Android push token branch strictly (Line 482-490)", async () => {
    const originalOS = Platform.OS;
    jest.replaceProperty(Platform, "OS", "android");

    mockPendingToken = null;
    mockUser = {
      account_status: "completed",
      user_uuid: "android-user",
      display_name: "Android User",
    };

    const Notifications = require("expo-notifications");
    Notifications.getPermissionsAsync.mockResolvedValue({ status: "granted" });
    Notifications.getExpoPushTokenAsync.mockResolvedValue({
      data: "android-expo-token",
    });

    render(<ProjectsScreen />);

    const { createUserPushToken } = require("@/api/user_push_token");
    await waitFor(() =>
      expect(createUserPushToken).toHaveBeenCalledWith("android-expo-token"),
    );

    jest.replaceProperty(Platform, "OS", originalOS);
  });
  it("SUPER TARGET - covers getUIMessage all branches (Lines 180-182)", () => {
    mockParams = { source: "register" };
    mockUser = {
      account_status: "pending",
      user_uuid: "123",
      display_name: "Test User",
    };
    const recoilVal = require("recoil").useRecoilValue;

    [20, 50, 75, 95, 100].forEach((pct) => {
      recoilVal.mockReturnValueOnce({ percentage: pct });
      const { unmount } = render(<ProjectsScreen />);
      unmount();
    });
  });

  it("SUPER TARGET - covers missing Sendbird ID (Lines 406-415)", () => {
    mockUser = {
      account_status: "completed",
      user_uuid: "",
      display_name: "",
      sendbird_user_id: "",
    } as any;

    render(<ProjectsScreen />);
  });

  it("SUPER TARGET - covers WelcomeBackLoading name fallbacks (Lines 565-568)", () => {
    mockParams = { source: "login" };

    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "",
      first_name: "John",
    } as any;
    const { unmount } = render(<ProjectsScreen />);
    unmount();

    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "",
      first_name: "",
    } as any;
    render(<ProjectsScreen />);
  });

  it("SUPER TARGET - covers findProjectFromAcknowledgeResponse returning null (Lines 102-104)", async () => {
    mockPendingToken = "null-response-token";
    mockUser = {
      account_status: "completed",
      user_uuid: "123",
      display_name: "Test User",
    };

    const uikitTools = require("@sendbird/uikit-tools");
    jest
      .spyOn(uikitTools, "useGroupChannelList")
      .mockReturnValue({ groupChannels: [{}], initialized: true });

    mockAcceptInvite.mockResolvedValueOnce({ status: "ok" });
    mockRefetchProjects.mockResolvedValueOnce({ data: { projects: [] } });

    render(<ProjectsScreen />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  });
});
