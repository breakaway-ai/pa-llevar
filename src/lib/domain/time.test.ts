import { expect, it } from "vitest";
import { businessDay, businessDayStart, formatTime } from "./time";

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
