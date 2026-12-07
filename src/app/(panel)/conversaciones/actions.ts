"use server";

import { revalidatePath } from "next/cache";
import { requireRestaurant } from "@/lib/auth";
import { adminDb } from "@/lib/db/admin";
import { botPauseMinutes } from "@/lib/env";
import { isUuid } from "@/lib/panel/queries";
import { WhatsAppError } from "@/lib/whatsapp/client";
import { sendTextForRestaurant } from "@/lib/whatsapp/send";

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

/** Meta's code when the customer hasn't written in the last 24 hours. */
const OUTSIDE_WINDOW = 131047;

/** The owner writes to the customer from the panel. The bot pauses like when she answers from WhatsApp. */
export async function sendOwnerMessage(customerId: string, text: string): Promise<ActionResult> {
  const { restaurant } = await requireRestaurant();
  if (!isUuid(customerId)) return { ok: false, error: "Conversación inválida" };
  const body = text.trim();
  if (!body) return { ok: false, error: "Escribe un mensaje" };
  if (body.length > 4096) return { ok: false, error: "El mensaje es muy largo" };

  const db = adminDb();
  const [customer, place] = await Promise.all([
    db
      .from("customers")
      .select("id, wa_id, bot_paused_manual")
      .eq("id", customerId)
      .eq("restaurant_id", restaurant.id)
      .maybeSingle(),
    db.from("restaurants").select("wa_phone_number_id").eq("id", restaurant.id).single(),
  ]);
  if (customer.error || place.error) return { ok: false, error: "No se pudo leer la conversación" };
  if (!customer.data) return { ok: false, error: "No encontré esa conversación" };
  const phoneNumberId = place.data.wa_phone_number_id;
  if (!phoneNumberId) return { ok: false, error: "Conecta tu WhatsApp para mandar mensajes desde aquí" };

  let waMessageId: string;
  try {
    ({ waMessageId } = await sendTextForRestaurant(phoneNumberId, customer.data.wa_id, body));
  } catch (err) {
    if (err instanceof WhatsAppError && err.code === OUTSIDE_WINDOW) {
      return {
        ok: false,
        error:
          "Pasaron más de 24 horas desde su último mensaje. WhatsApp no deja escribirle hasta que te vuelva a escribir.",
      };
    }
    console.error("sendOwnerMessage", err);
    return { ok: false, error: "WhatsApp no aceptó el mensaje. Intenta de nuevo." };
  }

  const inserted = await db.from("messages").insert({
    restaurant_id: restaurant.id,
    customer_id: customerId,
    direction: "out",
    actor: "owner",
    kind: "text",
    body,
    wa_message_id: waMessageId,
  });
  if (inserted.error) console.error("sendOwnerMessage insert", inserted.error.message);

  const until = new Date(Date.now() + botPauseMinutes() * 60_000).toISOString();
  await db
    .from("customers")
    .update({ bot_paused_until: until, bot_pause_reason: customer.data.bot_paused_manual ? "panel" : "owner_reply" })
    .eq("id", customerId);

  revalidatePath(`/conversaciones/${customerId}`);
  revalidatePath("/conversaciones");
  return { ok: true };
}
