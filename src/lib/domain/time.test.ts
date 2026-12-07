import { expect, it } from "vitest";
import { addDays, businessDay, businessDayStart, formatChatDay, formatChatStamp, formatDayLabel, formatTime } from "./time";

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

it("names chat days by Mexico City calendar day", () => {
  const now = new Date("2026-12-07T18:00:00Z"); // lunes 7, 12 p.m.
  expect(formatChatDay("2026-12-07T07:00:00Z", now)).toBe("Hoy");
  expect(formatChatDay("2026-12-07T03:00:00Z", now)).toBe("Ayer"); // domingo 6, 9 p.m. en CDMX
  expect(formatChatDay("2026-12-05T19:00:00Z", now)).toBe("sábado 5 de diciembre");
  expect(formatChatStamp("2026-12-07T17:05:00Z", now)).toMatch(/^11:05\s?a\.\s?m\.$/);
  expect(formatChatStamp("2026-12-05T19:00:00Z", now)).toBe("sáb 5");
});
