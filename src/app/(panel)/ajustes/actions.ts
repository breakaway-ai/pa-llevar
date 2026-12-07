"use server";

import { revalidatePath } from "next/cache";
import { requireRestaurant } from "@/lib/auth";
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
