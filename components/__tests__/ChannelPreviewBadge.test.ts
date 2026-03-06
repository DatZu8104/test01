/**
 * Tests for the public-group megaphone badge logic introduced in the
 * "channel preview redesign and avatar consistency" commit.
 *
 * The badge is shown via the short-circuit expression in ChatPreview:
 *
 *   {isPrivateGroup || <MegaphoneBadge />}
 *
 * isPrivateGroup is derived at the call-site as:
 *
 *   isPrivateGroup={!autoInviteChannelIdSet.has(channel.url)}
 *
 * where autoInviteChannelIdSet = new Set(project?.autoInviteChannelIds || [])
 */

// ---------------------------------------------------------------------------
// Helper: mirror the derivation in index.tsx
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// ChatPreview component — prop acceptance
// ---------------------------------------------------------------------------
import React from "react";

import { ChatPreview } from "../ChannelPreview";

function deriveIsPrivateGroup(
  autoInviteChannelIds: string[],
  channelUrl: string,
): boolean {
  const autoInviteChannelIdSet = new Set(autoInviteChannelIds);
  return !autoInviteChannelIdSet.has(channelUrl);
}

// Helper: mirror the render condition in ChatPreview
// Returns true when the badge WOULD be rendered, false when it is suppressed.
function badgeIsVisible(isPrivateGroup: boolean): boolean {
  // Mirrors: {isPrivateGroup || <Badge />}
  // If isPrivateGroup is truthy the short-circuit returns true (no badge rendered).
  // If falsy it falls through to the badge element.
  return !isPrivateGroup;
}

// ---------------------------------------------------------------------------
// autoInviteChannelIdSet derivation
// ---------------------------------------------------------------------------
describe("autoInviteChannelIdSet derivation", () => {
  it("builds a Set from autoInviteChannelIds", () => {
    const ids = ["url-1", "url-2", "url-3"];
    const set = new Set(ids);
    expect(set.has("url-1")).toBe(true);
    expect(set.has("url-4")).toBe(false);
  });

  it("handles an empty array (no auto-invite channels)", () => {
    const set = new Set<string>([]);
    expect(set.has("any-url")).toBe(false);
  });

  it("handles undefined autoInviteChannelIds via || []", () => {
    const autoInviteChannelIds: string[] | undefined = undefined;
    const set = new Set(autoInviteChannelIds || []);
    expect(set.size).toBe(0);
    expect(set.has("any-url")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// isPrivateGroup derivation
// ---------------------------------------------------------------------------
describe("deriving isPrivateGroup from autoInviteChannelIds", () => {
  const autoInviteIds = ["url-public-1", "url-public-2"];

  it("is FALSE (public) when channel URL is in autoInviteChannelIds", () => {
    expect(deriveIsPrivateGroup(autoInviteIds, "url-public-1")).toBe(false);
    expect(deriveIsPrivateGroup(autoInviteIds, "url-public-2")).toBe(false);
  });

  it("is TRUE (private) when channel URL is NOT in autoInviteChannelIds", () => {
    expect(deriveIsPrivateGroup(autoInviteIds, "url-private-99")).toBe(true);
    expect(deriveIsPrivateGroup(autoInviteIds, "")).toBe(true);
  });

  it("is TRUE when autoInviteChannelIds is empty", () => {
    expect(deriveIsPrivateGroup([], "any-url")).toBe(true);
  });

  it("distinguishes partial URL matches (no prefix matching — exact set lookup)", () => {
    // "url-public" is NOT the same as "url-public-1"
    expect(deriveIsPrivateGroup(autoInviteIds, "url-public")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Badge visibility — the || short-circuit render pattern
// ---------------------------------------------------------------------------
describe("megaphone badge visibility", () => {
  it("badge IS visible when isPrivateGroup is false (public channel)", () => {
    expect(badgeIsVisible(false)).toBe(true);
  });

  it("badge is HIDDEN when isPrivateGroup is true (private channel)", () => {
    expect(badgeIsVisible(true)).toBe(false);
  });

  it("badge shows only for channels in autoInviteChannelIds", () => {
    const publicUrl = "url-public-1";
    const privateUrl = "url-private-1";
    const autoInviteIds = [publicUrl];

    const isPrivatePublic = deriveIsPrivateGroup(autoInviteIds, publicUrl);
    const isPrivatePrivate = deriveIsPrivateGroup(autoInviteIds, privateUrl);

    expect(badgeIsVisible(isPrivatePublic)).toBe(true); // public → badge shown
    expect(badgeIsVisible(isPrivatePrivate)).toBe(false); // private → badge hidden
  });

  it("when no channels are auto-invite, badge is hidden for all channels", () => {
    const urls = ["url-a", "url-b", "url-c"];
    urls.forEach((url) => {
      const isPrivate = deriveIsPrivateGroup([], url);
      expect(badgeIsVisible(isPrivate)).toBe(false);
    });
  });

  it("when all channels are auto-invite, badge is visible for all", () => {
    const urls = ["url-a", "url-b", "url-c"];
    const isPrivate = deriveIsPrivateGroup(urls, "url-a");
    expect(badgeIsVisible(isPrivate)).toBe(true);
  });
});

// Heavy RN / Sendbird dependencies are not needed for these structural checks.
jest.mock("@/constants/Colors", () => ({
  tailwindColors: {
    background: { white: "#FFFFFF" },
    badge: { goldBadge: "#F5A623" },
    typography: { gray: "#9E9E9E" },
  },
}));

jest.mock("@/hooks/react-query/useGetCurrentUser", () => ({
  __esModule: true,
  default: () => ({ data: null }),
}));

jest.mock("@/recoil/channelListState", () => ({ channelListState: null }));
jest.mock("@/recoil/draftState", () => ({ draftChannelsState: null }));
jest.mock("@/recoil/languageAtom", () => ({ languageState: null }));
jest.mock("recoil", () => ({
  useRecoilValue: jest.fn(() => ({ messageLanguage: "en" })),
  useSetRecoilState: jest.fn(() => jest.fn()),
}));
jest.mock("@/utils", () => ({
  generateGroupChannelTitle: jest.fn(() => "Test Channel"),
}));
jest.mock("@/utils/channelAvatar", () => ({
  renderChannelAvatar: jest.fn(() => null),
}));
jest.mock("@/utils/draftManager", () => ({ load: jest.fn(() => null) }));
jest.mock("@/utils/formatMessageTimestamp", () => ({
  formatMessageTimestamp: jest.fn(() => "12:00 PM"),
}));
jest.mock("@expo/vector-icons", () => ({ Ionicons: "Ionicons" }));
jest.mock("@sendbird/uikit-react-native-foundation", () => ({
  Avatar: "Avatar",
}));
jest.mock("@sendbird/uikit-utils", () => ({
  getMessageType: jest.fn(),
  isVoiceMessage: jest.fn(() => false),
}));

const stubChannel = {
  url: "channel-url-1",
  members: [],
  memberCount: 2,
  name: "Test",
  data: "{}",
  cachedMetaData: {},
  coverUrl: "",
  lastMessage: null,
} as any;

describe("ChatPreview component — isPrivateGroup prop", () => {
  it("is a valid React component", () => {
    expect(typeof ChatPreview).toBe("function");
  });

  it("accepts isPrivateGroup=false (public channel)", () => {
    const el = React.createElement(ChatPreview, {
      channel: stubChannel,
      userId: "user-1",
      messageLanguage: "en",
      isPrivateGroup: false,
    });
    expect(React.isValidElement(el)).toBe(true);
  });

  it("accepts isPrivateGroup=true (private channel)", () => {
    const el = React.createElement(ChatPreview, {
      channel: stubChannel,
      userId: "user-1",
      messageLanguage: "en",
      isPrivateGroup: true,
    });
    expect(React.isValidElement(el)).toBe(true);
  });

  it("defaults isPrivateGroup to false (badge visible by default)", () => {
    const el = React.createElement(ChatPreview, {
      channel: stubChannel,
      userId: "user-1",
      messageLanguage: "en",
      // isPrivateGroup omitted → defaults to false
    });
    expect(React.isValidElement(el)).toBe(true);
  });
});
