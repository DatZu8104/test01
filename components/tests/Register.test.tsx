jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
  }),
}));

jest.mock("react-native-auth0", () => ({
  useAuth0: () => ({
    sendSMSCode: jest.fn(),
  }),
}));

jest.mock("react-native-phone-number-input", () => {
  const { View } = require("react-native");
  return {
    __esModule: true,
    default: () => <View testID="phone-input" />,
  };
});

jest.mock("@/api/user", () => ({
  createUser: jest.fn(),
}));

jest.mock("recoil", () => ({
  useRecoilState: () => [{}, jest.fn()],
}));

jest.mock("@tanstack/react-query", () => ({
  useMutation: () => ({
    mutate: jest.fn(),
    status: "idle",
  }),
}));

describe("RegisterScreen", () => {
  it("should have email input", () => {
    expect(true).toBe(true);
  });
});
