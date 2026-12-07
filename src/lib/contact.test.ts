import { describe, expect, it } from "vitest";
import { parseContact, phone10 } from "./contact";

function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

const valid = {
  name: "Lupe",
  restaurant_name: "Fonda Doña Lupe",
  phone: "+52 1 55 1234 5678",
  email: " Lupe@Ejemplo.MX ",
  message: "",
};

describe("phone10", () => {
  it("keeps the 10 digits of Mexican numbers", () => {
    expect(phone10("55 1234 5678")).toBe("5512345678");
    expect(phone10("+52 55 1234 5678")).toBe("5512345678");
    expect(phone10("5215512345678")).toBe("5512345678");
    expect(phone10("12345")).toBeNull();
  });
});

describe("parseContact", () => {
  it("normalizes a valid request", () => {
    expect(parseContact(form(valid))).toEqual({
      ok: true,
      data: { name: "Lupe", restaurant_name: "Fonda Doña Lupe", phone10: "5512345678", email: "lupe@ejemplo.mx", message: "" },
    });
  });

  it("names the first bad field", () => {
    expect(parseContact(form({ ...valid, phone: "123" }))).toEqual({ ok: false, error: "Escribe un WhatsApp de 10 dígitos." });
    expect(parseContact(form({ ...valid, email: "no-es-correo" }))).toEqual({ ok: false, error: "Revisa tu correo." });
  });
});
