import { expect, it } from "vitest";
import { toPhone10 } from "./phone";

it("strips the Mexican country code with and without the extra 1", () => {
  expect(toPhone10("5215512345678")).toBe("5512345678");
  expect(toPhone10("525512345678")).toBe("5512345678");
});

it("keeps a bare 10-digit number and ignores formatting", () => {
  expect(toPhone10("5512345678")).toBe("5512345678");
  expect(toPhone10("+52 1 55 1234 5678")).toBe("5512345678");
});

it("returns null for non-Mexican or malformed numbers", () => {
  expect(toPhone10("14155550123")).toBeNull();
  expect(toPhone10("")).toBeNull();
  expect(toPhone10("52551234567")).toBeNull();
});
