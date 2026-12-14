"use server";

import { revalidatePath } from "next/cache";
import { requireRestaurant } from "@/lib/auth";
import { isBotTone } from "@/lib/bot/tone";
import { parseClabe } from "@/lib/domain/clabe";
import { adminDb } from "@/lib/db/admin";
import { PeyError, createBankAccount } from "@/lib/pey/client";
import { publicCodiError } from "@/lib/pey/clabe";

export type RenameResult = { ok: true } | { ok: false; error: string };

/** Renames the signed-in owner's fonda. Same rule as onboarding: 2 to 80 characters. */
export async function renameRestaurant(formData: FormData): Promise<RenameResult> {
  const { restaurant } = await requireRestaurant();
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 80) {
    return { ok: false, error: "Escribe el nombre de la fonda, de 2 a 80 caracteres." };
  }
  const { error } = await adminDb().from("restaurants").update({ name }).eq("id", restaurant.id);
  if (error) return { ok: false, error: "No se pudo guardar el nombre. Intenta de nuevo." };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Saves the bot's voice. Cálido is the original one. */
export async function saveTone(formData: FormData): Promise<RenameResult> {
  const { restaurant } = await requireRestaurant();
  const raw = String(formData.get("tone") ?? "").trim();
  if (!isBotTone(raw)) return { ok: false, error: "Elige uno de los tonos." };
  const { error } = await adminDb().from("restaurants").update({ bot_tone: raw }).eq("id", restaurant.id);
  if (error) return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
  revalidatePath("/ajustes");
  return { ok: true };
}

/** Saves the thank-you after delivery and the Google review link (optional, https only). */
export async function saveThanks(formData: FormData): Promise<RenameResult> {
  const { restaurant } = await requireRestaurant();
  const thank = formData.get("thank") === "on";
  const raw = String(formData.get("reviewUrl") ?? "").trim();
  let url: string | null = null;
  if (raw) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== "https:") throw new Error();
      url = parsed.toString();
    } catch {
      return { ok: false, error: "El enlace debe empezar con https://, como el que te da Google para pedir reseñas." };
    }
  }
  const { error } = await adminDb()
    .from("restaurants")
    .update({ thank_on_delivery: thank, google_review_url: url })
    .eq("id", restaurant.id);
  if (error) return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
  revalidatePath("/ajustes");
  return { ok: true };
}

/** Registers the fonda's CLABE with pey and stores the id, last 4 and holder. Never the full CLABE. */
export async function saveClabe(formData: FormData): Promise<RenameResult> {
  const { restaurant } = await requireRestaurant();
  const holder = String(formData.get("holder") ?? "").replace(/\s+/g, " ").trim();
  if (holder.length < 2 || holder.length > 255) {
    return { ok: false, error: "Escribe el nombre del titular, como aparece en el banco." };
  }
  const parsed = parseClabe(String(formData.get("clabe") ?? ""));
  if (!parsed) {
    return { ok: false, error: "La CLABE debe tener 18 dígitos y el dígito verificador correcto." };
  }
  let registered: Awaited<ReturnType<typeof createBankAccount>>;
  try {
    registered = await createBankAccount({
      alias: restaurant.name.slice(0, 255),
      name: holder,
      clabe: parsed.clabe,
    });
  } catch (err) {
    if (err instanceof PeyError && err.type === "INVALID_CLABE") {
      return { ok: false, error: "pey no aceptó esa CLABE. Revisa que el banco tenga CoDi." };
    }
    console.error("[ajustes] no se pudo registrar la CLABE", err instanceof Error ? err.message : err);
    return { ok: false, error: "No se pudo registrar la cuenta. Intenta de nuevo." };
  }
  const { error } = await adminDb()
    .from("restaurants")
    .update({
      pey_bank_account_id: registered.id,
      clabe_last4: parsed.last4,
      account_holder_name: holder,
      codi_status: registered.codiStatus,
      codi_error: registered.codiStatus === "ERROR" ? publicCodiError(registered.errorMessage) : null,
      codi_checked_at: new Date().toISOString(),
    })
    .eq("id", restaurant.id);
  if (error) return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
  revalidatePath("/ajustes");
  return { ok: true };
}
