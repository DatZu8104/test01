import { render, act, waitFor } from "@testing-library/react-native";
import React from "react";

import AsyncImage from "../AsyncImage";

// --- Mocks ---

// Track the props passed to expo-image Image so we can simulate callbacks
let capturedImageProps: Record<string, unknown> = {};

jest.mock("expo-image", () => {
  const { View } = require("react-native");
  return {
    Image: (props: Record<string, unknown>) => {
      capturedImageProps = props;
      return <View testID="expo-image" {...props} />;
    },
  };
});

const mockGetViewUrlCached = jest.fn();
jest.mock("@/utils/viewUrlCache", () => ({
  getViewUrlCached: (...args: unknown[]) => mockGetViewUrlCached(...args),
}));

jest.mock("@/api/Logger", () => ({
  __esModule: true,
  default: { error: jest.fn(), log: jest.fn() },
}));

jest.mock(
  "classnames",
  () =>
    (...args: unknown[]) =>
      args.filter(Boolean).join(" "),
);

jest.mock("@/components/ui/box", () => {
  const { View } = require("react-native");
  return {
    Box: ({ children, ...props }: { children?: React.ReactNode }) => (
      <View {...props}>{children}</View>
    ),
  };
});

jest.mock("@/components/ui/hstack", () => {
  const { View } = require("react-native");
  return {
    HStack: ({ children, ...props }: { children?: React.ReactNode }) => (
      <View {...props}>{children}</View>
    ),
  };
});

jest.mock("@/components/ui/skeleton", () => {
  const { View } = require("react-native");
  return {
    Skeleton: (props: Record<string, unknown>) => (
      <View testID="skeleton" {...props} />
    ),
    SkeletonText: (props: Record<string, unknown>) => (
      <View testID="skeleton-text" {...props} />
    ),
  };
});

// Helper: trigger onError and wait for async side-effects to flush
const triggerError = async () => {
  await act(async () => {
    (capturedImageProps.onError as () => void)?.();
    // Allow microtasks (promise callbacks) to settle
    await new Promise((r) => setTimeout(r, 0));
  });
};

describe("AsyncImage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedImageProps = {};
  });

  // ---------------------------------------------------------------------------
  // Basic rendering
  // ---------------------------------------------------------------------------
  it("renders with source and shows loading skeleton initially", () => {
    const { getByTestId, getAllByTestId } = render(
      <AsyncImage source={{ uri: "https://example.com/photo.jpg" }} />,
    );

    expect(getByTestId("expo-image")).toBeTruthy();
    expect(getAllByTestId("skeleton").length).toBeGreaterThan(0);
  });

  it("hides skeleton after image loads", () => {
    const { queryAllByTestId } = render(
      <AsyncImage source={{ uri: "https://example.com/photo.jpg" }} />,
    );

    act(() => {
      (capturedImageProps.onLoadEnd as () => void)?.();
    });

    expect(queryAllByTestId("skeleton")).toHaveLength(0);
  });

  it("passes source to expo-image", () => {
    render(<AsyncImage source={{ uri: "https://cdn.example.com/img.jpg" }} />);

    expect(capturedImageProps.source).toEqual({
      uri: "https://cdn.example.com/img.jpg",
    });
  });

  // ---------------------------------------------------------------------------
  // Error handling — guard conditions
  // ---------------------------------------------------------------------------
  it("does NOT call getViewUrlCached on error when objectKey is not provided", async () => {
    render(<AsyncImage source={{ uri: "https://expired.url/photo.jpg" }} />);

    await triggerError();

    expect(mockGetViewUrlCached).not.toHaveBeenCalled();
  });

  it("does NOT call getViewUrlCached on error when sourceType is not provided", async () => {
    render(
      <AsyncImage
        source={{ uri: "https://expired.url/photo.jpg" }}
        objectKey="photos/project/photo.jpg"
      />,
    );

    await triggerError();

    expect(mockGetViewUrlCached).not.toHaveBeenCalled();
  });

  // ---------------------------------------------------------------------------
  // Error handling — retry logic
  // ---------------------------------------------------------------------------
  it("calls getViewUrlCached on error when objectKey and sourceType are provided", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://cdn.example.com/refreshed.jpg",
    });

    render(
      <AsyncImage
        source={{ uri: "https://expired.url/photo.jpg" }}
        objectKey="photos/project/photo.jpg"
        sourceType="photo"
      />,
    );

    await triggerError();

    expect(mockGetViewUrlCached).toHaveBeenCalledWith(
      "photos/project/photo.jpg",
      "photo",
    );
  });

  it("updates image source with refreshed URL after successful retry", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://cdn.example.com/refreshed.jpg",
    });

    render(
      <AsyncImage
        source={{ uri: "https://expired.url/photo.jpg" }}
        objectKey="photos/project/photo.jpg"
        sourceType="photo"
      />,
    );

    await triggerError();

    await waitFor(() => {
      expect(capturedImageProps.source).toEqual({
        uri: "https://cdn.example.com/refreshed.jpg",
      });
    });
  });

  it("retries only once — second error does NOT call getViewUrlCached again", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://cdn.example.com/refreshed.jpg",
    });

    render(
      <AsyncImage
        source={{ uri: "https://expired.url/photo.jpg" }}
        objectKey="photos/project/photo.jpg"
        sourceType="photo"
      />,
    );

    // First error → triggers retry
    await triggerError();
    expect(mockGetViewUrlCached).toHaveBeenCalledTimes(1);

    // Second error → should NOT retry again
    await triggerError();
    expect(mockGetViewUrlCached).toHaveBeenCalledTimes(1);
  });

  // ---------------------------------------------------------------------------
  // Error handling — failure paths
  // ---------------------------------------------------------------------------
  it("hides skeleton when getViewUrlCached returns no URL", async () => {
    mockGetViewUrlCached.mockResolvedValue({ url: null });

    const { queryAllByTestId } = render(
      <AsyncImage
        source={{ uri: "https://expired.url/photo.jpg" }}
        objectKey="photos/project/photo.jpg"
        sourceType="photo"
      />,
    );

    await triggerError();

    await waitFor(() => {
      expect(queryAllByTestId("skeleton")).toHaveLength(0);
    });
  });

  it("hides skeleton when getViewUrlCached throws an error", async () => {
    mockGetViewUrlCached.mockRejectedValue(new Error("Network error"));

    const { queryAllByTestId } = render(
      <AsyncImage
        source={{ uri: "https://expired.url/photo.jpg" }}
        objectKey="photos/project/photo.jpg"
        sourceType="photo"
      />,
    );

    await triggerError();

    await waitFor(() => {
      expect(queryAllByTestId("skeleton")).toHaveLength(0);
    });
  });

  // ---------------------------------------------------------------------------
  // sourceType variants
  // ---------------------------------------------------------------------------
  it("calls getViewUrlCached with media sourceType for video thumbnails", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://cdn.example.com/refreshed-video-thumb.jpg",
    });

    render(
      <AsyncImage
        source={{ uri: "https://expired.url/thumb.jpg" }}
        objectKey="videos/project/video.mp4"
        sourceType="media"
      />,
    );

    await triggerError();

    expect(mockGetViewUrlCached).toHaveBeenCalledWith(
      "videos/project/video.mp4",
      "media",
    );
  });

  // ---------------------------------------------------------------------------
  // Hides skeleton on error without objectKey
  // ---------------------------------------------------------------------------
  it("hides skeleton on error when no objectKey (no retry, just stops loading)", async () => {
    const { queryAllByTestId } = render(
      <AsyncImage source={{ uri: "https://expired.url/photo.jpg" }} />,
    );

    await triggerError();

    expect(queryAllByTestId("skeleton")).toHaveLength(0);
  });
});
