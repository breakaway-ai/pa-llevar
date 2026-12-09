"use server";

import { revalidatePath } from "next/cache";
import { requireRestaurant } from "@/lib/auth";
import { isBotTone } from "@/lib/bot/tone";
import { adminDb } from "@/lib/db/admin";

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

const MAX_TABLES = 200;

/** Saves how many tables the fonda has. Empty clears the limit. */
export async function saveTables(formData: FormData): Promise<RenameResult> {
  const { restaurant } = await requireRestaurant();
  const raw = String(formData.get("tableCount") ?? "").trim();
  let tableCount: number | null = null;
  if (raw) {
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1 || n > MAX_TABLES) {
      return { ok: false, error: `Escribe un número de mesas entre 1 y ${MAX_TABLES}.` };
    }
    tableCount = n;
  }
  const { error } = await adminDb().from("restaurants").update({ table_count: tableCount }).eq("id", restaurant.id);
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
