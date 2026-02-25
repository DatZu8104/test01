import { fireEvent, render, waitFor } from "@testing-library/react-native";
import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RecoilRoot } from "recoil";
import ProjectInviteModal from "../../app/project/[id]/project-invite-modal";
const mockOnClose = jest.fn();
jest.mock("expo-contacts", () => ({
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: "granted" }),
  getContactsAsync: jest.fn().mockResolvedValue({
    data: [
      {
        id: "1",
        name: "Test Contact",
        phoneNumbers: [{ number: "123456789" }],
      },
    ],
  }),
}));

jest.mock("@/hooks/react-query/useSendInvitation", () => ({
  __esModule: true,
  default: jest.fn(() => jest.fn()),
}));

// Mock the image asset
jest.mock(
  "../../../../assets/images/grouped-construction-illustration.png",
  () => ({}),
  {
    virtual: true,
  },
);

describe("ProjectInviteModal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders without crashing", () => {
    const { toJSON } = render(
      <SafeAreaProvider>
        <RecoilRoot>
          <ProjectInviteModal onClose={mockOnClose} />
        </RecoilRoot>
      </SafeAreaProvider>,
    );
    expect(toJSON()).toBeTruthy();
  });

  it("component is defined and can be imported", () => {
    expect(ProjectInviteModal).toBeDefined();
  });
});
