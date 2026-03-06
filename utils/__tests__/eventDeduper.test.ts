import { isDuplicateEvent } from "../eventDeduper";

describe("eventDeduper", () => {
  it("returns false for first event and true for duplicate within window", () => {
    const namespace = "event-deduper-test-1";
    const key = "same-event";
    const windowMs = 15_000;

    const first = isDuplicateEvent({ namespace, key, now: 1_000, windowMs });
    const second = isDuplicateEvent({ namespace, key, now: 5_000, windowMs });

    expect(first).toBe(false);
    expect(second).toBe(true);
  });

  it("returns false when same key is outside dedupe window", () => {
    const namespace = "event-deduper-test-2";
    const key = "same-event";
    const windowMs = 5_000;

    isDuplicateEvent({ namespace, key, now: 1_000, windowMs });
    const afterWindow = isDuplicateEvent({
      namespace,
      key,
      now: 7_000,
      windowMs,
    });

    expect(afterWindow).toBe(false);
  });

  it("isolates dedupe by namespace", () => {
    const key = "shared-key";
    const windowMs = 15_000;

    isDuplicateEvent({ namespace: "namespace-a", key, now: 2_000, windowMs });
    const inOtherNamespace = isDuplicateEvent({
      namespace: "namespace-b",
      key,
      now: 3_000,
      windowMs,
    });

    expect(inOtherNamespace).toBe(false);
  });

  it("isolates dedupe by key in the same namespace", () => {
    const namespace = "event-deduper-test-3";
    const windowMs = 15_000;

    isDuplicateEvent({ namespace, key: "event-1", now: 2_000, windowMs });
    const differentKey = isDuplicateEvent({
      namespace,
      key: "event-2",
      now: 3_000,
      windowMs,
    });

    expect(differentKey).toBe(false);
  });
});
