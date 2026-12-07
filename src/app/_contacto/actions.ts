"use server";

import { parseContact } from "@/lib/contact";
import { adminDb } from "@/lib/db/admin";

export type ContactResult = { ok: true } | { ok: false; error: string };

/** Saves a fonda's request for an account. We create the account by hand. */
export async function requestAccount(formData: FormData): Promise<ContactResult> {
  // Honeypot: people never see this field, bots fill it. Pretend it worked.
  if (String(formData.get("website") ?? "")) return { ok: true };

  const parsed = parseContact(formData);
  if (!parsed.ok) return parsed;

  try {
    const { error } = await adminDb().from("contact_requests").insert(parsed.data);
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (err) {
    console.error("contact_requests insert failed", err);
    return { ok: false, error: "No se pudo enviar. Intenta de nuevo en un momento." };
  }
}
