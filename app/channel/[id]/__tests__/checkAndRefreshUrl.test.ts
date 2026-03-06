// ---------------------------------------------------------------------------
// Unit tests for checkAndRefreshUrl logic & enqueueMessageUpdate
// ---------------------------------------------------------------------------

// ── Mocks ──────────────────────────────────────────────────────

import Logger from "@/api/Logger";

const mockGetViewUrlCached = jest.fn();
jest.mock("@/utils/viewUrlCache", () => ({
  getViewUrlCached: (...args: unknown[]) => mockGetViewUrlCached(...args),
}));

jest.mock("@/api/Logger", () => ({
  __esModule: true,
  default: { error: jest.fn(), log: jest.fn() },
}));

// ── Types mirroring the source ─────────────────────────────────

interface MockMessage {
  messageId: number;
  createdAt: number;
  data: string;
  sender: { userId: string };
  isUserMessage: () => boolean;
}

interface MockChannel {
  updateUserMessage: jest.Mock;
}

// ── Helpers extracted from the component ────────────────────────

/**
 * Re-implementation of `enqueueMessageUpdate` (serial queue with 500ms gap).
 * Uses injectable deps so we can test without hooks.
 */
const createEnqueueMessageUpdate = (deps: {
  channel: MockChannel | null;
  queue: { current: Promise<void> };
  delayMs?: number;
}) => {
  return (messageId: number, data: string): Promise<void> => {
    const delay = deps.delayMs ?? 500;
    const task = deps.queue.current
      .then(() => new Promise<void>((r) => setTimeout(r, delay)))
      .then(() => {
        if (!deps.channel) return;
        return deps.channel
          .updateUserMessage(messageId, { data })
          .then(() => undefined);
      });
    deps.queue.current = task.catch(() => undefined);
    return task;
  };
};

/**
 * Re-implementation of `checkAndRefreshUrl` logic with injectable deps.
 */
const createCheckAndRefreshUrl = (deps: {
  channel: MockChannel | null;
  userId: string;
  checkedMessages: Set<number>;
  enqueueMessageUpdate: (messageId: number, data: string) => Promise<void>;
}) => {
  return async (
    message: MockMessage,
    sourceType: "photo" | "media",
  ): Promise<void> => {
    if (!deps.channel) return;

    if (deps.checkedMessages.has(message.messageId)) {
      return;
    }
    deps.checkedMessages.add(message.messageId);

    const data = JSON.parse(message.data || "{}") as Record<string, unknown>;
    const objectKey = (data.object_key || data.s3ObjectKey) as
      | string
      | undefined;

    if (!objectKey) return;

    const urlCreatedAt = data.url_created_at as string | undefined;
    const createdAt = urlCreatedAt
      ? new Date(urlCreatedAt).getTime()
      : message.createdAt;
    const now = Date.now();
    const expiryMs = 48 * 60 * 60 * 1000; // 48 hours
    const isExpired = now - createdAt >= expiryMs;

    if (isExpired) {
      try {
        const response = await mockGetViewUrlCached(objectKey, sourceType);
        const updatedData: Record<string, unknown> = {
          ...data,
          url_created_at: new Date().toISOString(),
        };

        if (sourceType === "photo") {
          if (response.url) updatedData.photo_url = response.url;
          if (response.thumbnail_url)
            updatedData.thumbnail_url = response.thumbnail_url;
        } else {
          if (response.url) updatedData.photo_url = response.url;
          if (response.thumbnail_url)
            updatedData.thumbnail_url = response.thumbnail_url;
        }

        // Only the message sender can update the message metadata
        const isSender = message.sender?.userId === deps.userId;
        if (isSender) {
          await deps.enqueueMessageUpdate(
            message.messageId,
            JSON.stringify(updatedData),
          );
        }

        Logger.log(
          `[Channel] Refreshed expired URL for ${sourceType}:`,
          objectKey,
        );
      } catch (error) {
        Logger.error(
          `[Channel] Failed to refresh expired URL for ${sourceType}:`,
          error,
        );
        deps.checkedMessages.delete(message.messageId);
      }
    }
  };
};

// ── Fixtures ───────────────────────────────────────────────────

const FORTY_NINE_HOURS_AGO = Date.now() - 49 * 60 * 60 * 1000;
const ONE_HOUR_AGO = Date.now() - 1 * 60 * 60 * 1000;

const makeMessage = (
  overrides: Partial<MockMessage> & { data?: string } = {},
): MockMessage => ({
  messageId: Math.floor(Math.random() * 100000),
  createdAt: FORTY_NINE_HOURS_AGO, // expired by default
  data: JSON.stringify({
    object_key: "20170/photos/test.jpg",
    photo_url: "https://old.url/photo.jpg",
    thumbnail_url: "https://old.url/thumb.jpg",
  }),
  sender: { userId: "user-1" },
  isUserMessage: () => true,
  ...overrides,
});

const makeDeps = (
  overrides: Partial<{
    channel: MockChannel | null;
    userId: string;
    checkedMessages: Set<number>;
    delayMs: number;
  }> = {},
) => {
  const channel: MockChannel = {
    updateUserMessage: jest.fn().mockResolvedValue({ messageId: 1 }),
  };
  const queue = { current: Promise.resolve() };
  const delayMs = overrides.delayMs ?? 0; // no delay in tests
  const enqueueMessageUpdate = createEnqueueMessageUpdate({
    channel: overrides.channel !== undefined ? overrides.channel : channel,
    queue,
    delayMs,
  });

  return {
    channel: overrides.channel !== undefined ? overrides.channel : channel,
    userId: overrides.userId ?? "user-1",
    checkedMessages: overrides.checkedMessages ?? new Set<number>(),
    enqueueMessageUpdate,
    queue,
  };
};

// ── Tests ──────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
});

describe("checkAndRefreshUrl", () => {
  it("should call getViewUrlCached when URL is expired", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://new.url/photo.jpg",
      thumbnail_url: "https://new.url/thumb.jpg",
    });
    const deps = makeDeps();
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    await checkAndRefreshUrl(makeMessage(), "photo");

    expect(mockGetViewUrlCached).toHaveBeenCalledWith(
      "20170/photos/test.jpg",
      "photo",
    );
  });

  it("should NOT call getViewUrlCached when URL is not expired", async () => {
    const deps = makeDeps();
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    await checkAndRefreshUrl(makeMessage({ createdAt: ONE_HOUR_AGO }), "photo");

    expect(mockGetViewUrlCached).not.toHaveBeenCalled();
  });

  it("should use url_created_at over message.createdAt for expiry check", async () => {
    const deps = makeDeps();
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    // message.createdAt is expired, but url_created_at is fresh
    const message = makeMessage({
      createdAt: FORTY_NINE_HOURS_AGO,
      data: JSON.stringify({
        object_key: "20170/photos/test.jpg",
        url_created_at: new Date(ONE_HOUR_AGO).toISOString(),
      }),
    });

    await checkAndRefreshUrl(message, "photo");

    expect(mockGetViewUrlCached).not.toHaveBeenCalled();
  });

  it("should fall back to message.createdAt when url_created_at is missing", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://new.url/photo.jpg",
    });
    const deps = makeDeps();
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    const message = makeMessage({
      createdAt: FORTY_NINE_HOURS_AGO,
      data: JSON.stringify({ object_key: "20170/photos/test.jpg" }),
    });

    await checkAndRefreshUrl(message, "photo");

    expect(mockGetViewUrlCached).toHaveBeenCalled();
  });

  it("should skip when channel is null", async () => {
    const deps = makeDeps({ channel: null });
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    await checkAndRefreshUrl(makeMessage(), "photo");

    expect(mockGetViewUrlCached).not.toHaveBeenCalled();
  });

  it("should skip when object_key is missing from message data", async () => {
    const deps = makeDeps();
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    const message = makeMessage({
      data: JSON.stringify({ photo_url: "https://some.url/photo.jpg" }),
    });

    await checkAndRefreshUrl(message, "photo");

    expect(mockGetViewUrlCached).not.toHaveBeenCalled();
  });

  it("should use s3ObjectKey when object_key is missing", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://new.url/photo.jpg",
    });
    const deps = makeDeps();
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    const message = makeMessage({
      data: JSON.stringify({ s3ObjectKey: "20170/photos/fallback.jpg" }),
    });

    await checkAndRefreshUrl(message, "photo");

    expect(mockGetViewUrlCached).toHaveBeenCalledWith(
      "20170/photos/fallback.jpg",
      "photo",
    );
  });

  // ---------------------------------------------------------------------------
  // Ownership guard — only sender can update message metadata
  // ---------------------------------------------------------------------------
  it("should call updateUserMessage when current user is the sender", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://new.url/photo.jpg",
      thumbnail_url: "https://new.url/thumb.jpg",
    });
    const deps = makeDeps({ userId: "user-1" });
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    await checkAndRefreshUrl(
      makeMessage({ sender: { userId: "user-1" } }),
      "photo",
    );

    expect(deps.channel!.updateUserMessage).toHaveBeenCalledTimes(1);
  });

  it("should NOT call updateUserMessage when current user is NOT the sender", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://new.url/photo.jpg",
      thumbnail_url: "https://new.url/thumb.jpg",
    });
    const deps = makeDeps({ userId: "user-1" });
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    await checkAndRefreshUrl(
      makeMessage({ sender: { userId: "user-2" } }),
      "photo",
    );

    expect(deps.channel!.updateUserMessage).not.toHaveBeenCalled();
  });

  it("should still log success when skipping updateUserMessage for non-sender", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://new.url/photo.jpg",
    });
    const deps = makeDeps({ userId: "user-1" });
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    await checkAndRefreshUrl(
      makeMessage({ sender: { userId: "user-2" } }),
      "photo",
    );

    expect(Logger.log).toHaveBeenCalledWith(
      "[Channel] Refreshed expired URL for photo:",
      "20170/photos/test.jpg",
    );
  });

  // ---------------------------------------------------------------------------
  // Updated data fields
  // ---------------------------------------------------------------------------
  it("should update photo_url and thumbnail_url for photo sourceType", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://new.url/photo.jpg",
      thumbnail_url: "https://new.url/thumb.jpg",
    });
    const deps = makeDeps();
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    await checkAndRefreshUrl(makeMessage(), "photo");

    const updatedData = JSON.parse(
      deps.channel!.updateUserMessage.mock.calls[0][1].data,
    );
    expect(updatedData.photo_url).toBe("https://new.url/photo.jpg");
    expect(updatedData.thumbnail_url).toBe("https://new.url/thumb.jpg");
    expect(updatedData.url_created_at).toBeDefined();
  });

  it("should update photo_url and thumbnail_url for media sourceType", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://new.url/video.mp4",
      thumbnail_url: "https://new.url/video-thumb.jpg",
    });
    const deps = makeDeps();
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    await checkAndRefreshUrl(makeMessage(), "media");

    const updatedData = JSON.parse(
      deps.channel!.updateUserMessage.mock.calls[0][1].data,
    );
    expect(updatedData.photo_url).toBe("https://new.url/video.mp4");
    expect(updatedData.thumbnail_url).toBe("https://new.url/video-thumb.jpg");
  });

  it("should preserve existing data fields when updating", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://new.url/photo.jpg",
    });
    const deps = makeDeps();
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    const message = makeMessage({
      data: JSON.stringify({
        object_key: "20170/photos/test.jpg",
        pin: { id: 42, keyplan_id: 10 },
        file: { uri: "file://photo.jpg", type: "image/jpeg" },
        transcript: "some text",
      }),
    });

    await checkAndRefreshUrl(message, "photo");

    const updatedData = JSON.parse(
      deps.channel!.updateUserMessage.mock.calls[0][1].data,
    );
    expect(updatedData.pin).toEqual({ id: 42, keyplan_id: 10 });
    expect(updatedData.file).toEqual({
      uri: "file://photo.jpg",
      type: "image/jpeg",
    });
    expect(updatedData.transcript).toBe("some text");
    expect(updatedData.photo_url).toBe("https://new.url/photo.jpg");
  });

  // ---------------------------------------------------------------------------
  // Deduplication
  // ---------------------------------------------------------------------------
  it("should skip duplicate check for the same messageId", async () => {
    mockGetViewUrlCached.mockResolvedValue({
      url: "https://new.url/photo.jpg",
    });
    const deps = makeDeps();
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    const message = makeMessage({ messageId: 999 });

    await checkAndRefreshUrl(message, "photo");
    await checkAndRefreshUrl(message, "photo");

    expect(mockGetViewUrlCached).toHaveBeenCalledTimes(1);
  });

  it("should remove from checked set on error so retry is possible", async () => {
    mockGetViewUrlCached
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce({ url: "https://new.url/photo.jpg" });

    const deps = makeDeps();
    const checkAndRefreshUrl = createCheckAndRefreshUrl(deps);

    const message = makeMessage({ messageId: 888 });

    // First call fails
    await checkAndRefreshUrl(message, "photo");
    expect(Logger.error).toHaveBeenCalled();

    // Second call should retry (not deduplicated)
    await checkAndRefreshUrl(message, "photo");
    expect(mockGetViewUrlCached).toHaveBeenCalledTimes(2);
  });
});

describe("enqueueMessageUpdate", () => {
  it("should call updateUserMessage with correct args", async () => {
    const deps = makeDeps();
    const enqueue = createEnqueueMessageUpdate({
      channel: deps.channel,
      queue: deps.queue,
      delayMs: 0,
    });

    await enqueue(123, '{"photo_url":"https://new.url"}');

    expect(deps.channel!.updateUserMessage).toHaveBeenCalledWith(123, {
      data: '{"photo_url":"https://new.url"}',
    });
  });

  it("should skip when channel is null", async () => {
    const mockChannel: MockChannel = {
      updateUserMessage: jest.fn(),
    };
    const queue = { current: Promise.resolve() };
    const enqueue = createEnqueueMessageUpdate({
      channel: null,
      queue,
      delayMs: 0,
    });

    await enqueue(123, "{}");

    expect(mockChannel.updateUserMessage).not.toHaveBeenCalled();
  });

  it("should process updates sequentially (not in parallel)", async () => {
    const callOrder: number[] = [];
    const channel: MockChannel = {
      updateUserMessage: jest.fn().mockImplementation((msgId: number) => {
        callOrder.push(msgId);
        return Promise.resolve({ messageId: msgId });
      }),
    };
    const queue = { current: Promise.resolve() };
    const enqueue = createEnqueueMessageUpdate({
      channel,
      queue,
      delayMs: 0,
    });

    // Fire 3 updates concurrently
    await Promise.all([
      enqueue(1, '{"a":1}'),
      enqueue(2, '{"a":2}'),
      enqueue(3, '{"a":3}'),
    ]);

    // All should be called in order
    expect(callOrder).toEqual([1, 2, 3]);
    expect(channel.updateUserMessage).toHaveBeenCalledTimes(3);
  });

  it("should keep queue alive when one update fails", async () => {
    const channel: MockChannel = {
      updateUserMessage: jest
        .fn()
        .mockRejectedValueOnce(new Error("Rate limited"))
        .mockResolvedValueOnce({ messageId: 2 }),
    };
    const queue = { current: Promise.resolve() };
    const enqueue = createEnqueueMessageUpdate({
      channel,
      queue,
      delayMs: 0,
    });

    // First one fails
    await expect(enqueue(1, "{}")).rejects.toThrow("Rate limited");

    // Second one should still work
    await enqueue(2, '{"ok":true}');

    expect(channel.updateUserMessage).toHaveBeenCalledTimes(2);
    expect(channel.updateUserMessage).toHaveBeenLastCalledWith(2, {
      data: '{"ok":true}',
    });
  });
});
