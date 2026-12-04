import { expect, it } from "vitest";
import { addDays, businessDay, businessDayStart, formatDayLabel, formatTime } from "./time";

it("uses the Mexico City calendar day, not UTC", () => {
  expect(businessDay(new Date("2026-12-05T03:30:00Z"))).toBe("2026-12-04");
  expect(businessDay(new Date("2026-12-05T06:00:00Z"))).toBe("2026-12-05");
});

it("starts the business day at midnight in Mexico City", () => {
  expect(businessDayStart("2026-12-05").toISOString()).toBe("2026-12-05T06:00:00.000Z");
});

it("formats times in Mexico City on a 12 hour clock", () => {
  expect(formatTime("2026-12-05T19:05:00Z")).toMatch(/^1:05\s?p\.\s?m\.$/);
});

it("moves between business days across months", () => {
  expect(addDays("2026-12-01", -1)).toBe("2026-11-30");
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
});

it("labels a business day with weekday and number", () => {
  expect(formatDayLabel("2026-12-05")).toBe("sáb 5");
});
