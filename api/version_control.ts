import axios from "./axios";
import { withSentryLog } from "./Logger";

export const getKeyplanVersion = withSentryLog(async () => {
  const response = await axios.get<{ hash: string }>(
    `/version-control/keyplan`,
  );

  return response?.data;
});
