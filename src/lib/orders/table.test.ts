import { expect, it } from "vitest";
import { validateTableLabel } from "./table";

it("keeps any label when the fonda has not set a table count", () => {
  expect(validateTableLabel("ventana", null)).toEqual({ ok: true, label: "ventana" });
  expect(validateTableLabel(" 4 ", undefined)).toEqual({ ok: true, label: "4" });
});

it("accepts a table inside the range and normalizes leading zeros", () => {
  expect(validateTableLabel("04", 12)).toEqual({ ok: true, label: "4" });
  expect(validateTableLabel("12", 12)).toEqual({ ok: true, label: "12" });
});

it("rejects a table that is not a number or is outside the range", () => {
  expect(validateTableLabel("la de la ventana", 8)).toEqual({ ok: false, problem: "not_a_number" });
  expect(validateTableLabel("0", 8)).toEqual({ ok: false, problem: "out_of_range" });
  expect(validateTableLabel("9", 8)).toEqual({ ok: false, problem: "out_of_range" });
  expect(validateTableLabel("", 8)).toEqual({ ok: false, problem: "not_a_number" });
});
