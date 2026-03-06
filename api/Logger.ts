import * as Sentry from "@sentry/react-native";
const Logger = {
  log: (...args: any[]) => {
    if (__DEV__) {
      console.log(...args);
    } else {
      Sentry.captureMessage(args.map(String).join(","));
    }
  },
  error: (message: any, exception: unknown) => {
    if (__DEV__) {
      console.error(message, exception);
    } else {
      Sentry.captureException(exception, message);
    }
  },
};

export const withSentryLog = <T extends (...args: any[]) => any>(
  callback: T,
): T => {
  return (async (...args: Parameters<T>): Promise<Awaited<ReturnType<T>>> => {
    try {
      return await callback(...args);
    } catch (error) {
      Sentry.captureException(error);
      throw error;
    }
  }) as T;
};

export default Logger;
