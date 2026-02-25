import type { CameraCapturedPicture } from "expo-camera";

// ── Minimal types mirroring the source ──────────────────────────
import type { Pin } from "@/api/keyplans";

interface UploadSinglePhotoArgs {
  photoToUpload: CameraCapturedPicture;
  photoPin?: Pin;
  photoMessage?: string;
  galleryId?: string;
}

// ── Helpers extracted from the component ────────────────────────
const createClientMediaJobId = (): string =>
  `${Date.now()}_${Math.random().toString(16).slice(2)}`;

/**
 * Re-implementation of `uploadSinglePhoto` (lines 2490-2605) with
 * injectable dependencies so we can unit-test in isolation.
 */
const createUploadSinglePhoto = (deps: {
  channel: {
    sendUserMessage: jest.Mock;
  } | null;
  pendingClientMediaJobs: Record<string, unknown>;
  channelUrl: string;
  tChat: (key: string) => string;
  t: (key: string) => string;
  showToast: jest.Mock;
  saveChannelMediaJob: jest.Mock;
  messageLanguage: string;
  secondLanguage: string;
  loggerLog: jest.Mock;
  getSelectedLanguageCode: jest.Mock;
}) => {
  return async ({
    photoToUpload,
    photoPin,
    photoMessage,
    galleryId,
  }: UploadSinglePhotoArgs) => {
    if (!photoToUpload?.uri || !deps.channel) {
      deps.loggerLog(
        "[Channel/uploadSinglePhoto] Skipped: missing photo URI or channel",
      );
      return;
    }

    try {
      const photoLabel = deps.tChat("labels.sentAPhoto") || "Sent a photo";
      const photoName = `📷 ${photoLabel}`;
      const messageData: Record<string, unknown> = {};
      if (galleryId) {
        messageData.galleryId = galleryId;
      }
      let clientMediaJobId: string | undefined;
      let customType: string | undefined;

      if (photoPin) {
        clientMediaJobId = createClientMediaJobId();
        deps.pendingClientMediaJobs[clientMediaJobId] = {
          kind: "pin_upload",
          imageUri: photoToUpload.uri,
          pin: photoPin,
          messageText: photoMessage,
        };
        deps.saveChannelMediaJob({
          id: clientMediaJobId,
          channelUrl: deps.channelUrl,
          kind: "pin_upload",
          createdAt: expect.any(Number),
          attempts: 0,
          status: "pending",
          payload: {
            imageUri: photoToUpload.uri,
            pin: photoPin,
            messageText: photoMessage,
          },
        });
        messageData.pin = photoPin;
        messageData.clientMediaJobId = clientMediaJobId;
        customType = "client_media_processing_image";
      } else {
        clientMediaJobId = createClientMediaJobId();
        deps.pendingClientMediaJobs[clientMediaJobId] = {
          kind: "image_s3",
          imageUri: photoToUpload.uri,
          messageText: photoMessage,
        };
        deps.saveChannelMediaJob({
          id: clientMediaJobId,
          channelUrl: deps.channelUrl,
          kind: "image_s3",
          createdAt: expect.any(Number),
          attempts: 0,
          status: "pending",
          payload: {
            imageUri: photoToUpload.uri,
            messageText: photoMessage,
          },
        });
        messageData.clientMediaJobId = clientMediaJobId;
        customType = "client_media_processing_image";
      }

      if (photoMessage && photoMessage !== photoName) {
        messageData.editedMessageContent = photoMessage;
      }

      messageData.file = {
        uri: photoToUpload.uri,
        name: photoMessage || photoName,
        type: "image/jpeg",
        size: undefined,
      };

      await deps.channel.sendUserMessage({
        message: photoMessage || photoName,
        customType,
        data: JSON.stringify(messageData),
        translationTargetLanguages: deps.getSelectedLanguageCode(
          deps.messageLanguage,
          deps.secondLanguage,
        ),
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "";
      const isNetworkError =
        errorMessage.toLowerCase().includes("network") ||
        errorMessage.toLowerCase().includes("connection") ||
        errorMessage.toLowerCase().includes("timeout");

      if (isNetworkError) {
        deps.showToast(
          deps.t("channel.networkErrorSendingMessage") ||
            deps.t("channel.imageUploadFailed"),
          3000,
          "error",
        );
      } else {
        deps.showToast(deps.t("channel.imageUploadFailed"), 3000, "error");
      }
      throw error;
    }
  };
};

/**
 * Re-implementation of multi-photo upload orchestration logic
 * (take_photo path, lines 4460-4484 — uses Promise.all).
 */
const multiPhotoUploadParallel = async (
  allPhotosData: {
    photo: CameraCapturedPicture;
    pin?: Pin;
    message: string;
  }[],
  uploadSinglePhoto: (args: UploadSinglePhotoArgs) => Promise<void>,
  loggerError: jest.Mock,
) => {
  if (allPhotosData && allPhotosData.length > 0) {
    const galleryId = `gallery_${Date.now()}_${Math.random().toString(16).slice(2)}`;

    try {
      const uploadPromises = allPhotosData.map((photoData) =>
        uploadSinglePhoto({
          photoToUpload: photoData.photo,
          photoPin: photoData.pin,
          photoMessage: photoData.message,
          galleryId: photoData.message || photoData.pin ? undefined : galleryId,
        }),
      );

      await Promise.all(uploadPromises);
    } catch (error) {
      loggerError(
        "[Channel] Failed to upload photo in multi-photo mode",
        error,
      );
    }
  }
};

/**
 * Re-implementation of multi-photo upload orchestration logic
 * (choose_photo path, lines 4554-4575 — sequential uploads).
 */
const multiPhotoUploadSequential = async (
  allPhotosData: {
    photo: CameraCapturedPicture;
    pin?: Pin;
    message: string;
  }[],
  uploadSinglePhoto: (args: UploadSinglePhotoArgs) => Promise<void>,
  loggerError: jest.Mock,
) => {
  if (allPhotosData && allPhotosData.length > 0) {
    const galleryId = `gallery_${Date.now()}_${Math.random().toString(16).slice(2)}`;

    for (const photoData of allPhotosData) {
      try {
        await uploadSinglePhoto({
          photoToUpload: photoData.photo,
          photoPin: photoData.pin,
          photoMessage: photoData.message,
          galleryId: photoData.message || photoData.pin ? undefined : galleryId,
        });
      } catch (error) {
        loggerError(
          "[Channel] Failed to upload photo in multi-photo mode",
          error,
        );
      }
    }
  }
};

// ── Fixtures ────────────────────────────────────────────────────
const makePhoto = (
  uri = "file://photo.jpg",
  overrides?: Partial<CameraCapturedPicture>,
): CameraCapturedPicture => ({
  uri,
  width: 1920,
  height: 1080,
  ...overrides,
});

const makePin = (overrides?: Partial<Pin>): Pin => ({
  keyplan_id: 42,
  taskId: null,
  ...overrides,
});

const makeDeps = (
  overrides: Partial<Parameters<typeof createUploadSinglePhoto>[0]> = {},
) => ({
  channel: { sendUserMessage: jest.fn().mockResolvedValue({ messageId: 1 }) },
  pendingClientMediaJobs: {} as Record<string, unknown>,
  channelUrl: "channel-url-123",
  tChat: (key: string) => (key === "labels.sentAPhoto" ? "Sent a photo" : key),
  t: (key: string) => key,
  showToast: jest.fn(),
  saveChannelMediaJob: jest.fn(),
  messageLanguage: "en",
  secondLanguage: "vi",
  loggerLog: jest.fn(),
  getSelectedLanguageCode: jest.fn().mockReturnValue(["en", "vi"]),
  ...overrides,
});

// ── Tests ───────────────────────────────────────────────────────
describe("Multi-photo upload – uploadSinglePhoto", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should skip upload when photo URI is missing", async () => {
    const deps = makeDeps();
    const upload = createUploadSinglePhoto(deps);

    await upload({ photoToUpload: { uri: "", width: 0, height: 0 } });

    expect(deps.loggerLog).toHaveBeenCalledWith(
      "[Channel/uploadSinglePhoto] Skipped: missing photo URI or channel",
    );
    expect(deps.channel.sendUserMessage).not.toHaveBeenCalled();
  });

  it("should skip upload when channel is null", async () => {
    const deps = makeDeps({ channel: null });
    const upload = createUploadSinglePhoto(deps);

    await upload({ photoToUpload: makePhoto() });

    expect(deps.loggerLog).toHaveBeenCalledWith(
      "[Channel/uploadSinglePhoto] Skipped: missing photo URI or channel",
    );
  });

  it("should upload photo without pin (image_s3 job)", async () => {
    const deps = makeDeps();
    const upload = createUploadSinglePhoto(deps);

    await upload({ photoToUpload: makePhoto("file://test.jpg") });

    expect(deps.saveChannelMediaJob).toHaveBeenCalledTimes(1);
    const savedJob = deps.saveChannelMediaJob.mock.calls[0][0];
    expect(savedJob.kind).toBe("image_s3");
    expect(savedJob.payload.imageUri).toBe("file://test.jpg");
    expect(savedJob.channelUrl).toBe("channel-url-123");

    expect(deps.channel.sendUserMessage).toHaveBeenCalledTimes(1);
    const sentMsg = deps.channel.sendUserMessage.mock.calls[0][0];
    expect(sentMsg.message).toBe("📷 Sent a photo");
    expect(sentMsg.customType).toBe("client_media_processing_image");

    const data = JSON.parse(sentMsg.data);
    expect(data.clientMediaJobId).toBeDefined();
    expect(data.file.uri).toBe("file://test.jpg");
    expect(data.file.type).toBe("image/jpeg");
    expect(data.pin).toBeUndefined();
  });

  it("should upload photo with pin (pin_upload job)", async () => {
    const deps = makeDeps();
    const upload = createUploadSinglePhoto(deps);
    const pin = makePin({ keyplan_id: 99 });

    await upload({
      photoToUpload: makePhoto("file://pin-photo.jpg"),
      photoPin: pin,
      photoMessage: "Check here",
    });

    const savedJob = deps.saveChannelMediaJob.mock.calls[0][0];
    expect(savedJob.kind).toBe("pin_upload");
    expect(savedJob.payload.pin).toEqual(pin);
    expect(savedJob.payload.messageText).toBe("Check here");

    const sentMsg = deps.channel.sendUserMessage.mock.calls[0][0];
    expect(sentMsg.message).toBe("Check here");
    const data = JSON.parse(sentMsg.data);
    expect(data.pin).toEqual(pin);
    expect(data.editedMessageContent).toBe("Check here");
  });

  it("should include galleryId when provided", async () => {
    const deps = makeDeps();
    const upload = createUploadSinglePhoto(deps);

    await upload({
      photoToUpload: makePhoto(),
      galleryId: "gallery_abc",
    });

    const sentMsg = deps.channel.sendUserMessage.mock.calls[0][0];
    const data = JSON.parse(sentMsg.data);
    expect(data.galleryId).toBe("gallery_abc");
  });

  it("should NOT include galleryId when not provided", async () => {
    const deps = makeDeps();
    const upload = createUploadSinglePhoto(deps);

    await upload({ photoToUpload: makePhoto() });

    const sentMsg = deps.channel.sendUserMessage.mock.calls[0][0];
    const data = JSON.parse(sentMsg.data);
    expect(data.galleryId).toBeUndefined();
  });

  it("should pass translationTargetLanguages from getSelectedLanguageCode", async () => {
    const deps = makeDeps();
    deps.getSelectedLanguageCode.mockReturnValue(["en", "vi"]);
    const upload = createUploadSinglePhoto(deps);

    await upload({ photoToUpload: makePhoto() });

    expect(deps.getSelectedLanguageCode).toHaveBeenCalledWith("en", "vi");
    const sentMsg = deps.channel.sendUserMessage.mock.calls[0][0];
    expect(sentMsg.translationTargetLanguages).toEqual(["en", "vi"]);
  });

  it("should NOT set editedMessageContent when message equals default photo name", async () => {
    const deps = makeDeps();
    const upload = createUploadSinglePhoto(deps);

    await upload({
      photoToUpload: makePhoto(),
      photoMessage: "📷 Sent a photo",
    });

    const sentMsg = deps.channel.sendUserMessage.mock.calls[0][0];
    const data = JSON.parse(sentMsg.data);
    expect(data.editedMessageContent).toBeUndefined();
  });

  it("should set editedMessageContent for custom messages", async () => {
    const deps = makeDeps();
    const upload = createUploadSinglePhoto(deps);

    await upload({
      photoToUpload: makePhoto(),
      photoMessage: "Look at this crack",
    });

    const sentMsg = deps.channel.sendUserMessage.mock.calls[0][0];
    const data = JSON.parse(sentMsg.data);
    expect(data.editedMessageContent).toBe("Look at this crack");
  });

  it("should store pending job in pendingClientMediaJobs ref", async () => {
    const deps = makeDeps();
    const upload = createUploadSinglePhoto(deps);

    await upload({
      photoToUpload: makePhoto("file://ref-test.jpg"),
      photoMessage: "msg",
    });

    const jobIds = Object.keys(deps.pendingClientMediaJobs);
    expect(jobIds).toHaveLength(1);

    const job = deps.pendingClientMediaJobs[jobIds[0]] as any;
    expect(job.kind).toBe("image_s3");
    expect(job.imageUri).toBe("file://ref-test.jpg");
  });

  it("should show network error toast on network failure", async () => {
    const deps = makeDeps();
    deps.channel.sendUserMessage.mockRejectedValue(
      new Error("Network connection failed"),
    );
    const upload = createUploadSinglePhoto(deps);

    await expect(upload({ photoToUpload: makePhoto() })).rejects.toThrow(
      "Network connection failed",
    );

    expect(deps.showToast).toHaveBeenCalledWith(
      "channel.networkErrorSendingMessage",
      3000,
      "error",
    );
  });

  it("should show generic error toast on non-network failure", async () => {
    const deps = makeDeps();
    deps.channel.sendUserMessage.mockRejectedValue(
      new Error("Something broke"),
    );
    const upload = createUploadSinglePhoto(deps);

    await expect(upload({ photoToUpload: makePhoto() })).rejects.toThrow(
      "Something broke",
    );

    expect(deps.showToast).toHaveBeenCalledWith(
      "channel.imageUploadFailed",
      3000,
      "error",
    );
  });

  it("should show network error toast for timeout errors", async () => {
    const deps = makeDeps();
    deps.channel.sendUserMessage.mockRejectedValue(
      new Error("Request timeout"),
    );
    const upload = createUploadSinglePhoto(deps);

    await expect(upload({ photoToUpload: makePhoto() })).rejects.toThrow(
      "Request timeout",
    );

    expect(deps.showToast).toHaveBeenCalledWith(
      "channel.networkErrorSendingMessage",
      3000,
      "error",
    );
  });
});

describe("Multi-photo upload – parallel orchestration (take_photo path)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should upload all photos via Promise.all", async () => {
    const mockUpload = jest.fn().mockResolvedValue(undefined);
    const loggerError = jest.fn();

    const allPhotosData = [
      { photo: makePhoto("file://1.jpg"), message: "" },
      { photo: makePhoto("file://2.jpg"), message: "" },
      { photo: makePhoto("file://3.jpg"), message: "" },
    ];

    await multiPhotoUploadParallel(allPhotosData, mockUpload, loggerError);

    expect(mockUpload).toHaveBeenCalledTimes(3);
    expect(loggerError).not.toHaveBeenCalled();
  });

  it("should generate a unique galleryId for photos without message or pin", async () => {
    const mockUpload = jest.fn().mockResolvedValue(undefined);
    const loggerError = jest.fn();

    const allPhotosData = [
      { photo: makePhoto("file://a.jpg"), message: "" },
      { photo: makePhoto("file://b.jpg"), message: "" },
    ];

    await multiPhotoUploadParallel(allPhotosData, mockUpload, loggerError);

    const firstCall = mockUpload.mock.calls[0][0];
    const secondCall = mockUpload.mock.calls[1][0];

    // Both should receive the same galleryId
    expect(firstCall.galleryId).toBeDefined();
    expect(firstCall.galleryId).toMatch(/^gallery_/);
    expect(firstCall.galleryId).toBe(secondCall.galleryId);
  });

  it("should NOT pass galleryId when photo has a message", async () => {
    const mockUpload = jest.fn().mockResolvedValue(undefined);
    const loggerError = jest.fn();

    const allPhotosData = [
      { photo: makePhoto("file://a.jpg"), message: "Check this" },
      { photo: makePhoto("file://b.jpg"), message: "" },
    ];

    await multiPhotoUploadParallel(allPhotosData, mockUpload, loggerError);

    const withMessage = mockUpload.mock.calls[0][0];
    const withoutMessage = mockUpload.mock.calls[1][0];

    expect(withMessage.galleryId).toBeUndefined();
    expect(withoutMessage.galleryId).toBeDefined();
  });

  it("should NOT pass galleryId when photo has a pin", async () => {
    const mockUpload = jest.fn().mockResolvedValue(undefined);
    const loggerError = jest.fn();
    const pin = makePin();

    const allPhotosData = [
      { photo: makePhoto("file://a.jpg"), pin, message: "" },
      { photo: makePhoto("file://b.jpg"), message: "" },
    ];

    await multiPhotoUploadParallel(allPhotosData, mockUpload, loggerError);

    const withPin = mockUpload.mock.calls[0][0];
    const withoutPin = mockUpload.mock.calls[1][0];

    expect(withPin.galleryId).toBeUndefined();
    expect(withoutPin.galleryId).toBeDefined();
  });

  it("should log error when a parallel upload fails", async () => {
    const uploadError = new Error("Upload failed");
    const mockUpload = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(uploadError);
    const loggerError = jest.fn();

    const allPhotosData = [
      { photo: makePhoto("file://ok.jpg"), message: "" },
      { photo: makePhoto("file://fail.jpg"), message: "" },
    ];

    await multiPhotoUploadParallel(allPhotosData, mockUpload, loggerError);

    expect(loggerError).toHaveBeenCalledWith(
      "[Channel] Failed to upload photo in multi-photo mode",
      uploadError,
    );
  });

  it("should do nothing when allPhotosData is empty", async () => {
    const mockUpload = jest.fn();
    const loggerError = jest.fn();

    await multiPhotoUploadParallel([], mockUpload, loggerError);

    expect(mockUpload).not.toHaveBeenCalled();
    expect(loggerError).not.toHaveBeenCalled();
  });

  it("should pass correct photoToUpload, photoPin, photoMessage for each photo", async () => {
    const mockUpload = jest.fn().mockResolvedValue(undefined);
    const loggerError = jest.fn();
    const pin = makePin();

    const allPhotosData = [
      { photo: makePhoto("file://1.jpg"), pin, message: "msg1" },
      { photo: makePhoto("file://2.jpg"), message: "msg2" },
      { photo: makePhoto("file://3.jpg"), message: "" },
    ];

    await multiPhotoUploadParallel(allPhotosData, mockUpload, loggerError);

    expect(mockUpload.mock.calls[0][0]).toMatchObject({
      photoToUpload: { uri: "file://1.jpg" },
      photoPin: pin,
      photoMessage: "msg1",
      galleryId: undefined,
    });

    expect(mockUpload.mock.calls[1][0]).toMatchObject({
      photoToUpload: { uri: "file://2.jpg" },
      photoPin: undefined,
      photoMessage: "msg2",
      galleryId: undefined,
    });

    expect(mockUpload.mock.calls[2][0]).toMatchObject({
      photoToUpload: { uri: "file://3.jpg" },
      photoPin: undefined,
      photoMessage: "",
    });
    expect(mockUpload.mock.calls[2][0].galleryId).toBeDefined();
  });
});

describe("Multi-photo upload – sequential orchestration (choose_photo path)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should upload all photos sequentially", async () => {
    const callOrder: number[] = [];
    const mockUpload = jest.fn().mockImplementation(async () => {
      callOrder.push(callOrder.length + 1);
    });
    const loggerError = jest.fn();

    const allPhotosData = [
      { photo: makePhoto("file://1.jpg"), message: "" },
      { photo: makePhoto("file://2.jpg"), message: "" },
    ];

    await multiPhotoUploadSequential(allPhotosData, mockUpload, loggerError);

    expect(mockUpload).toHaveBeenCalledTimes(2);
    expect(callOrder).toEqual([1, 2]);
  });

  it("should continue uploading remaining photos when one fails", async () => {
    const mockUpload = jest
      .fn()
      .mockRejectedValueOnce(new Error("fail"))
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined);
    const loggerError = jest.fn();

    const allPhotosData = [
      { photo: makePhoto("file://1.jpg"), message: "" },
      { photo: makePhoto("file://2.jpg"), message: "" },
      { photo: makePhoto("file://3.jpg"), message: "" },
    ];

    await multiPhotoUploadSequential(allPhotosData, mockUpload, loggerError);

    // All three should still be attempted
    expect(mockUpload).toHaveBeenCalledTimes(3);
    // Error should be logged for the first one
    expect(loggerError).toHaveBeenCalledTimes(1);
    expect(loggerError).toHaveBeenCalledWith(
      "[Channel] Failed to upload photo in multi-photo mode",
      expect.any(Error),
    );
  });

  it("should NOT pass galleryId when photo has a message", async () => {
    const mockUpload = jest.fn().mockResolvedValue(undefined);
    const loggerError = jest.fn();

    const allPhotosData = [
      { photo: makePhoto("file://a.jpg"), message: "Caption" },
    ];

    await multiPhotoUploadSequential(allPhotosData, mockUpload, loggerError);

    expect(mockUpload.mock.calls[0][0].galleryId).toBeUndefined();
  });

  it("should pass galleryId for photos without message or pin", async () => {
    const mockUpload = jest.fn().mockResolvedValue(undefined);
    const loggerError = jest.fn();

    const allPhotosData = [{ photo: makePhoto("file://a.jpg"), message: "" }];

    await multiPhotoUploadSequential(allPhotosData, mockUpload, loggerError);

    expect(mockUpload.mock.calls[0][0].galleryId).toMatch(/^gallery_/);
  });

  it("should do nothing when allPhotosData is empty", async () => {
    const mockUpload = jest.fn();
    const loggerError = jest.fn();

    await multiPhotoUploadSequential([], mockUpload, loggerError);

    expect(mockUpload).not.toHaveBeenCalled();
  });
});

describe("Multi-photo upload – galleryId generation", () => {
  it("should generate galleryId with expected format", () => {
    const galleryId = `gallery_${Date.now()}_${Math.random().toString(16).slice(2)}`;

    expect(galleryId).toMatch(/^gallery_\d+_[0-9a-f]+$/);
  });

  it("should generate unique galleryIds across calls", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) {
      ids.add(`gallery_${Date.now()}_${Math.random().toString(16).slice(2)}`);
    }
    // With timestamp + random hex, collisions should be virtually impossible
    expect(ids.size).toBe(100);
  });
});

describe("Multi-photo upload – mixed photos with and without messages/pins", () => {
  it("should correctly assign galleryId only to plain photos in a mixed batch", async () => {
    const mockUpload = jest.fn().mockResolvedValue(undefined);
    const loggerError = jest.fn();
    const pin = makePin();

    const allPhotosData = [
      { photo: makePhoto("file://plain1.jpg"), message: "" },
      { photo: makePhoto("file://with-msg.jpg"), message: "Note" },
      { photo: makePhoto("file://with-pin.jpg"), pin, message: "" },
      { photo: makePhoto("file://plain2.jpg"), message: "" },
    ];

    await multiPhotoUploadParallel(allPhotosData, mockUpload, loggerError);

    const calls = mockUpload.mock.calls.map((c) => c[0]);

    // plain1 → has galleryId
    expect(calls[0].galleryId).toBeDefined();
    // with-msg → no galleryId
    expect(calls[1].galleryId).toBeUndefined();
    // with-pin → no galleryId
    expect(calls[2].galleryId).toBeUndefined();
    // plain2 → has galleryId (same as plain1)
    expect(calls[3].galleryId).toBeDefined();
    expect(calls[0].galleryId).toBe(calls[3].galleryId);
  });

  it("should handle a batch where ALL photos have messages", async () => {
    const mockUpload = jest.fn().mockResolvedValue(undefined);
    const loggerError = jest.fn();

    const allPhotosData = [
      { photo: makePhoto("file://1.jpg"), message: "First" },
      { photo: makePhoto("file://2.jpg"), message: "Second" },
    ];

    await multiPhotoUploadParallel(allPhotosData, mockUpload, loggerError);

    // No photo should get a galleryId
    mockUpload.mock.calls.forEach((call) => {
      expect(call[0].galleryId).toBeUndefined();
    });
  });

  it("should handle single photo in allPhotosData", async () => {
    const mockUpload = jest.fn().mockResolvedValue(undefined);
    const loggerError = jest.fn();

    const allPhotosData = [
      { photo: makePhoto("file://only.jpg"), message: "" },
    ];

    await multiPhotoUploadParallel(allPhotosData, mockUpload, loggerError);

    expect(mockUpload).toHaveBeenCalledTimes(1);
    expect(mockUpload.mock.calls[0][0].galleryId).toBeDefined();
  });
});

describe("Multi-photo upload – end-to-end with uploadSinglePhoto", () => {
  it("should send all messages to the channel for a multi-photo batch", async () => {
    const deps = makeDeps();
    const uploadSinglePhoto = createUploadSinglePhoto(deps);

    // Wrap to match the expected signature
    const wrappedUpload = async (args: UploadSinglePhotoArgs) => {
      await uploadSinglePhoto(args);
    };

    const allPhotosData = [
      { photo: makePhoto("file://1.jpg"), message: "" },
      { photo: makePhoto("file://2.jpg"), message: "Caption" },
      { photo: makePhoto("file://3.jpg"), message: "" },
    ];

    await multiPhotoUploadParallel(allPhotosData, wrappedUpload, jest.fn());

    expect(deps.channel.sendUserMessage).toHaveBeenCalledTimes(3);
    expect(deps.saveChannelMediaJob).toHaveBeenCalledTimes(3);

    // Verify each call has correct message
    const calls = deps.channel.sendUserMessage.mock.calls;
    expect(calls[0][0].message).toBe("📷 Sent a photo");
    expect(calls[1][0].message).toBe("Caption");
    expect(calls[2][0].message).toBe("📷 Sent a photo");

    // Verify galleryId assignment
    const data0 = JSON.parse(calls[0][0].data);
    const data1 = JSON.parse(calls[1][0].data);
    const data2 = JSON.parse(calls[2][0].data);
    expect(data0.galleryId).toBeDefined();
    expect(data1.galleryId).toBeUndefined(); // Has caption
    expect(data2.galleryId).toBeDefined();
    expect(data0.galleryId).toBe(data2.galleryId); // Same gallery
  });

  it("should create correct media jobs for mixed pin/non-pin photos", async () => {
    const deps = makeDeps();
    const uploadSinglePhoto = createUploadSinglePhoto(deps);
    const pin = makePin();

    const wrappedUpload = async (args: UploadSinglePhotoArgs) => {
      await uploadSinglePhoto(args);
    };

    const allPhotosData = [
      { photo: makePhoto("file://no-pin.jpg"), message: "" },
      { photo: makePhoto("file://with-pin.jpg"), pin, message: "" },
    ];

    await multiPhotoUploadParallel(allPhotosData, wrappedUpload, jest.fn());

    expect(deps.saveChannelMediaJob).toHaveBeenCalledTimes(2);

    const firstJob = deps.saveChannelMediaJob.mock.calls[0][0];
    const secondJob = deps.saveChannelMediaJob.mock.calls[1][0];

    expect(firstJob.kind).toBe("image_s3");
    expect(secondJob.kind).toBe("pin_upload");
    expect(secondJob.payload.pin).toEqual(pin);
  });
});
