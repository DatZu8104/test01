import moment from "moment";

/**
 * Formats a Sendbird message timestamp for display in the channel preview.
 * - Within the last 24 hours: "hh:mm A" (e.g. "02:30 PM")
 * - Within the last 7 days: day abbreviation (e.g. "Mon")
 * - Older: "DD/MM/YY" (e.g. "25/12/24")
 */
export const formatMessageTimestamp = (
  createdAt: number | undefined,
): string => {
  if (!createdAt) return "";
  const now = moment();
  const messageTime = moment(createdAt);
  if (now.diff(messageTime, "hours") < 24) {
    return messageTime.format("hh:mm A");
  }
  if (now.diff(messageTime, "days") < 7) {
    return messageTime.format("ddd");
  }
  return messageTime.format("DD/MM/YY");
};
