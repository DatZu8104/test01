import axios from "./axios";
import Logger, { withSentryLog } from "./Logger";
const PATH = "/device-token";

const getTokenExists = async (pushToken: string) => {
  try {
    const response = await axios.get<{
      user_uuid: string;
      push_token: string;
      exists: boolean;
    }>(PATH, {
      params: {
        push_token: pushToken,
      },
    });

    return response.data.exists;
  } catch {
    return false;
  }
};

export const createUserPushToken = withSentryLog(async (pushToken: string) => {
  const tokenExists = await getTokenExists(pushToken);

  if (tokenExists) {
    return;
  }

  const response = await axios.post(PATH, {
    push_token: pushToken,
  });

  return response.data;
});

export const deleteUserPushToken = withSentryLog(async (pushToken: string) => {
  try {
    if (await getTokenExists(pushToken)) {
      const response = await axios.delete(PATH, {
        data: {
          push_token: pushToken,
        },
      });
      return response.data;
    }
  } catch {
    Logger.log("Error deleting user push token");
  }
});
