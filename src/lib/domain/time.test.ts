import { expect, it } from "vitest";
import {
  addDays,
  businessDay,
  businessDayStart,
  calendarDay,
  formatChatDay,
  formatChatStamp,
  formatDayLabel,
  formatTime,
  isPublishedToday,
} from "./time";

it("uses the Mexico City calendar day, not UTC", () => {
  expect(businessDay(new Date("2026-12-05T03:30:00Z"))).toBe("2026-12-04");
  expect(businessDay(new Date("2026-12-05T06:00:00Z"))).toBe("2026-12-05");
});

it("treats a published menu as today's only on the Mexico City day", () => {
  // 03:30Z is still the previous evening in Mexico City.
  const evening = new Date("2026-12-05T03:30:00Z");
  expect(isPublishedToday("published", "2026-12-04", evening)).toBe(true);
  expect(isPublishedToday("published", "2026-12-05", evening)).toBe(false);
  // 18:00Z is noon in Mexico City. A date column serialized at midnight UTC stays that day.
  const noon = new Date("2026-12-05T18:00:00Z");
  expect(calendarDay("2026-12-05T00:00:00.000Z")).toBe("2026-12-05");
  expect(isPublishedToday("published", "2026-12-05T00:00:00.000Z", noon)).toBe(true);
  expect(isPublishedToday("draft", "2026-12-05", noon)).toBe(false);
  expect(isPublishedToday("published", "2026-12-04", noon)).toBe(false);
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

it("names chat days by Mexico City calendar day", () => {
  const now = new Date("2026-12-07T18:00:00Z"); // lunes 7, 12 p.m.
  expect(formatChatDay("2026-12-07T07:00:00Z", now)).toBe("Hoy");
  expect(formatChatDay("2026-12-07T03:00:00Z", now)).toBe("Ayer"); // domingo 6, 9 p.m. en CDMX
  expect(formatChatDay("2026-12-05T19:00:00Z", now)).toBe("sábado 5 de diciembre");
  expect(formatChatStamp("2026-12-07T17:05:00Z", now)).toMatch(/^11:05\s?a\.\s?m\.$/);
  expect(formatChatStamp("2026-12-05T19:00:00Z", now)).toBe("sáb 5");
});
