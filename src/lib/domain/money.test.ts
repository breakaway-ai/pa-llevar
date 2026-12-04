import { expect, it } from "vitest";
import { centsToPesos, formatMXN } from "./money";

it("formats centavos as Mexican pesos", () => {
  expect(formatMXN(125050)).toBe("$1,250.50");
  expect(formatMXN(8500)).toBe("$85.00");
  expect(formatMXN(1)).toBe("$0.01");
});

it("converts centavos to pesos without float drift", () => {
  expect(centsToPesos(1)).toBe(0.01);
  expect(centsToPesos(37500)).toBe(375);
  expect(centsToPesos(1999)).toBe(19.99);
});
