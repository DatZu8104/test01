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
jest.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));
jest.mock("@/components/ToastProvider", () => ({
  useToast: () => ({ show: jest.fn() }),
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

  it("covers Invite Token and navigates to project tabs", async () => {
    mockPendingToken = "invite-123";
    mockIsLoadingUser = true;

    const { rerender } = render(<ProjectsScreen />);

    mockIsLoadingUser = false;
    rerender(<ProjectsScreen />);

    await waitFor(() => expect(mockAcceptInvite).toHaveBeenCalled());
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
});
