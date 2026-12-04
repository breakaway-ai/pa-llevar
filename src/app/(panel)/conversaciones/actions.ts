"use server";

import { revalidatePath } from "next/cache";
import { requireRestaurant } from "@/lib/auth";
import { adminDb } from "@/lib/db/admin";
import { isUuid } from "@/lib/panel/queries";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** The owner takes the chat, or gives it back to the bot. */
export async function setBotPaused(customerId: string, paused: boolean): Promise<ActionResult> {
  const { restaurant } = await requireRestaurant();
  if (!isUuid(customerId)) return { ok: false, error: "Conversación inválida" };

  const customer = await adminDb()
    .from("customers")
    .select("id")
    .eq("id", customerId)
    .eq("restaurant_id", restaurant.id)
    .maybeSingle();
  if (customer.error) return { ok: false, error: "No se pudo leer la conversación" };
  if (!customer.data) return { ok: false, error: "No encontré esa conversación" };

  const { error } = await adminDb()
    .from("customers")
    .update(
      paused
        ? { bot_paused_manual: true, bot_pause_reason: "panel", bot_paused_until: null }
        : { bot_paused_manual: false, bot_pause_reason: null, bot_paused_until: null },
    )
    .eq("id", customerId);
  if (error) return { ok: false, error: "No se pudo cambiar la pausa" };

  revalidatePath(`/conversaciones/${customerId}`);
  revalidatePath("/conversaciones");
  return { ok: true };
}
