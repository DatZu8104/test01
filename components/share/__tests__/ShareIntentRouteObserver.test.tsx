import React from "react";

import { render, waitFor } from "@testing-library/react-native";

import ShareIntentRouteObserver from "../ShareIntentRouteObserver";

const mockReplace = jest.fn();

let mockPathname = "/project";
let mockShareIntentContext = {
  hasShareIntent: false,
  isReady: false,
};

jest.mock("expo-router", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({
    replace: mockReplace,
  }),
}));

jest.mock("expo-share-intent", () => ({
  useShareIntentContext: () => mockShareIntentContext,
}));

describe("ShareIntentRouteObserver", () => {
  beforeEach(() => {
    mockReplace.mockReset();
    mockPathname = "/project";
    mockShareIntentContext = {
      hasShareIntent: false,
      isReady: false,
    };
  });

  it("does not redirect before share intent is ready", () => {
    render(<ShareIntentRouteObserver />);

    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("redirects to /share-intake when a share intent exists off share flow screens", async () => {
    mockPathname = "/channel/abc";
    mockShareIntentContext = {
      hasShareIntent: true,
      isReady: true,
    };

    render(<ShareIntentRouteObserver />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/share-intake");
    });
  });

  it("does not redirect when already on /share-intake", () => {
    mockPathname = "/share-intake";
    mockShareIntentContext = {
      hasShareIntent: true,
      isReady: true,
    };

    render(<ShareIntentRouteObserver />);

    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("does not redirect when already on /share-annotate", () => {
    mockPathname = "/share-annotate";
    mockShareIntentContext = {
      hasShareIntent: true,
      isReady: true,
    };

    render(<ShareIntentRouteObserver />);

    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("redirects at most once per active intent and can redirect again after reset", async () => {
    mockPathname = "/project";
    mockShareIntentContext = {
      hasShareIntent: true,
      isReady: true,
    };

    const { rerender } = render(<ShareIntentRouteObserver />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledTimes(1);
    });

    rerender(<ShareIntentRouteObserver />);
    expect(mockReplace).toHaveBeenCalledTimes(1);

    mockShareIntentContext = {
      hasShareIntent: false,
      isReady: true,
    };
    rerender(<ShareIntentRouteObserver />);

    mockPathname = "/project";
    mockShareIntentContext = {
      hasShareIntent: true,
      isReady: true,
    };
    rerender(<ShareIntentRouteObserver />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledTimes(2);
    });
  });
});
