import { expect, it } from "vitest";
import { businessDay } from "./time";

it("uses the Mexico City calendar day, not UTC", () => {
  expect(businessDay(new Date("2026-12-05T03:30:00Z"))).toBe("2026-12-04");
  expect(businessDay(new Date("2026-12-05T06:00:00Z"))).toBe("2026-12-05");
});
