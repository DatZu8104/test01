import axios from "./axios";
import { withSentryLog } from "./Logger";

export type User = {
  nick_name: string;
  user_id: string;
  profile_url: string;
  nickname: string;
};

export const getUsers = withSentryLog(async () => {
  const response = await axios.get<{ users: User[] }>(`/sendbird/users`);
  return response.data?.users;
});
