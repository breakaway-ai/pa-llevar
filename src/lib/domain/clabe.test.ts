import { describe, expect, it } from "vitest";
import { parseClabe } from "./clabe";

describe("parseClabe", () => {
  it("accepts a CLABE whose check digit matches", () => {
    expect(parseClabe("012180015826225713")).toEqual({ clabe: "012180015826225713", last4: "5713" });
    expect(parseClabe("0121 8001 5826 225713")).toEqual({ clabe: "012180015826225713", last4: "5713" });
  });

  it("rejects a bad check digit, the wrong length and letters", () => {
    expect(parseClabe("012180015826225714")).toBeNull();
    expect(parseClabe("01218001582622571")).toBeNull();
    expect(parseClabe("0121800158262257131")).toBeNull();
    expect(parseClabe("abcdefghijklmnopqr")).toBeNull();
    expect(parseClabe("")).toBeNull();
  });
});
