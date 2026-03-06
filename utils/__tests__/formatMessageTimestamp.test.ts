import moment from "moment";
import { formatMessageTimestamp } from "../formatMessageTimestamp";

// Control "now" so timestamp boundaries are deterministic.
// We pin "now" to a fixed instant and express test inputs relative to it.
const FIXED_NOW = moment("2024-06-15T14:00:00");

let mockNow: moment.Moment;

jest.mock("moment", () => {
  const actualMoment = jest.requireActual<typeof import("moment")>("moment");

  // The factory is called two ways:
  //   moment()           → returns mockNow
  //   moment(timestamp)  → returns actual moment for that timestamp
  const mockMomentFn = jest.fn(
    (inp?: moment.MomentInput): moment.Moment =>
      inp === undefined ? mockNow.clone() : actualMoment(inp),
  );

  // Carry over static methods / prototype so moment chains work normally.
  Object.assign(mockMomentFn, actualMoment);
  mockMomentFn.prototype = actualMoment.prototype;

  return mockMomentFn;
});

beforeEach(() => {
  mockNow = FIXED_NOW.clone();
});

describe("formatMessageTimestamp", () => {
  describe("edge cases", () => {
    it("returns empty string for undefined", () => {
      expect(formatMessageTimestamp(undefined)).toBe("");
    });

    it("returns empty string for 0", () => {
      expect(formatMessageTimestamp(0)).toBe("");
    });
  });

  describe("within the last 24 hours → hh:mm A", () => {
    it("returns time for a message sent 1 hour ago", () => {
      const oneHourAgo = FIXED_NOW.clone().subtract(1, "hour");
      const result = formatMessageTimestamp(oneHourAgo.valueOf());
      expect(result).toBe(oneHourAgo.format("hh:mm A"));
    });

    it("returns time for a message sent 23 hours ago", () => {
      const almostADay = FIXED_NOW.clone().subtract(23, "hours");
      const result = formatMessageTimestamp(almostADay.valueOf());
      expect(result).toBe(almostADay.format("hh:mm A"));
    });

    it("returns time for a message sent moments ago", () => {
      const justNow = FIXED_NOW.clone().subtract(5, "minutes");
      const result = formatMessageTimestamp(justNow.valueOf());
      expect(result).toBe(justNow.format("hh:mm A"));
    });

    it("result matches hh:mm A pattern", () => {
      const recent = FIXED_NOW.clone().subtract(2, "hours");
      const result = formatMessageTimestamp(recent.valueOf());
      expect(result).toMatch(/^\d{2}:\d{2} (AM|PM)$/);
    });
  });

  describe("1–6 days ago → day abbreviation (ddd)", () => {
    it("returns day abbreviation for a message sent 1 day ago", () => {
      const yesterday = FIXED_NOW.clone()
        .subtract(1, "day")
        .subtract(1, "hour"); // ensure > 24h
      const result = formatMessageTimestamp(yesterday.valueOf());
      expect(result).toBe(yesterday.format("ddd"));
    });

    it("returns day abbreviation for a message sent 3 days ago", () => {
      const threeDaysAgo = FIXED_NOW.clone().subtract(3, "days");
      const result = formatMessageTimestamp(threeDaysAgo.valueOf());
      expect(result).toBe(threeDaysAgo.format("ddd"));
    });

    it("returns day abbreviation for a message sent 6 days ago", () => {
      const sixDaysAgo = FIXED_NOW.clone().subtract(6, "days");
      const result = formatMessageTimestamp(sixDaysAgo.valueOf());
      expect(result).toBe(sixDaysAgo.format("ddd"));
    });

    it("result is a 3-letter day abbreviation", () => {
      const twoDaysAgo = FIXED_NOW.clone().subtract(2, "days");
      const result = formatMessageTimestamp(twoDaysAgo.valueOf());
      expect(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]).toContain(
        result,
      );
    });
  });

  describe("7+ days ago → DD/MM/YY date", () => {
    it("returns date for a message sent exactly 7 days ago", () => {
      const sevenDaysAgo = FIXED_NOW.clone().subtract(7, "days");
      const result = formatMessageTimestamp(sevenDaysAgo.valueOf());
      expect(result).toBe(sevenDaysAgo.format("DD/MM/YY"));
    });

    it("returns date for a message sent 30 days ago", () => {
      const thirtyDaysAgo = FIXED_NOW.clone().subtract(30, "days");
      const result = formatMessageTimestamp(thirtyDaysAgo.valueOf());
      expect(result).toBe(thirtyDaysAgo.format("DD/MM/YY"));
    });

    it("returns date for a message sent 1 year ago", () => {
      const oneYearAgo = FIXED_NOW.clone().subtract(1, "year");
      const result = formatMessageTimestamp(oneYearAgo.valueOf());
      expect(result).toBe(oneYearAgo.format("DD/MM/YY"));
    });

    it("result matches DD/MM/YY pattern", () => {
      const old = FIXED_NOW.clone().subtract(14, "days");
      const result = formatMessageTimestamp(old.valueOf());
      expect(result).toMatch(/^\d{2}\/\d{2}\/\d{2}$/);
    });
  });
});
