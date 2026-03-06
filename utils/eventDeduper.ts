interface DedupeEventParams {
  key: string;
  namespace: string;
  now?: number;
  windowMs: number;
}

const lastSeenByEvent = new Map<string, number>();

export const isDuplicateEvent = ({
  key,
  namespace,
  now = Date.now(),
  windowMs,
}: DedupeEventParams): boolean => {
  const dedupeKey = `${namespace}:${key}`;
  const previousSeenAt = lastSeenByEvent.get(dedupeKey);

  if (typeof previousSeenAt === "number" && now - previousSeenAt < windowMs) {
    return true;
  }

  lastSeenByEvent.set(dedupeKey, now);
  return false;
};
