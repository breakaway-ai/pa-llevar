import { expect, it } from "vitest";
import { buildConcept, buildNumRef } from "./concept";

it("builds an ASCII concept with the order number and restaurant", () => {
  expect(buildConcept(123, "Fonda Doña Mary's", false)).toBe("Pa llevar 123 Fonda Dona Marys");
});

it("prefixes demo charges", () => {
  expect(buildConcept(123, "Fonda", true)).toBe("DEMO Pa llevar 123 Fonda");
});

it("never exceeds 40 characters", () => {
  expect(buildConcept(7, "x".repeat(80), false).length).toBeLessThanOrEqual(40);
  expect(buildConcept(1234567, "Fonda La Esperanza de San Juan", true).length).toBeLessThanOrEqual(40);
});

it("builds a 1 to 7 digit numeric reference that is never zero", () => {
  expect(buildNumRef(123)).toBe("123");
  expect(buildNumRef(12345678)).toBe("2345678");
  expect(buildNumRef(10000000)).toBe("1");
});
