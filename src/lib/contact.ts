import { z } from "zod";

/** Accepts "55 1234 5678", "+52 55 1234 5678" or "5215512345678" and keeps the 10 digits. */
export function phone10(raw: string): string | null {
  const digits = raw.replace(/\D/g, "").replace(/^52(1)?(?=\d{10}$)/, "");
  return /^\d{10}$/.test(digits) ? digits : null;
}

const text = (min: number, max: number) => z.string().trim().min(min).max(max);

const schema = z.object({
  name: text(2, 80),
  restaurant_name: text(2, 80),
  phone10: z.string().regex(/^\d{10}$/),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  message: z.string().trim().max(1000),
});

export type ContactRequest = z.infer<typeof schema>;

export function parseContact(form: FormData): { ok: true; data: ContactRequest } | { ok: false; error: string } {
  const get = (key: string) => String(form.get(key) ?? "");
  const parsed = schema.safeParse({
    name: get("name"),
    restaurant_name: get("restaurant_name"),
    phone10: phone10(get("phone")) ?? "",
    email: get("email"),
    message: get("message"),
  });
  if (parsed.success) return { ok: true, data: parsed.data };
  const field = parsed.error.issues[0]?.path[0];
  const errors: Record<string, string> = {
    name: "Escribe tu nombre, de 2 a 80 caracteres.",
    restaurant_name: "Escribe el nombre de la fonda, de 2 a 80 caracteres.",
    phone10: "Escribe un WhatsApp de 10 dígitos.",
    email: "Revisa tu correo.",
    message: "El mensaje puede tener hasta 1000 caracteres.",
  };
  return { ok: false, error: errors[String(field)] ?? "Revisa los datos e intenta de nuevo." };
}
