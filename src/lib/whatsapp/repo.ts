import { adminDb } from "@/lib/db/admin";
import { botPauseMinutes } from "@/lib/env";
import { toPhone10 } from "@/lib/domain/phone";
import type { InboundMessage, OwnerEcho, SaveResult } from "./inbound";

const UNIQUE_VIOLATION = "23505";

/** Stores an inbound message, creating or refreshing its customer. Deduplicates on wa_message_id. */
export async function saveInbound(msg: InboundMessage): Promise<SaveResult> {
  const db = adminDb();

  const restaurant = await db
    .from("restaurants")
    .select("id")
    .eq("wa_phone_number_id", msg.phoneNumberId)
    .maybeSingle();
  if (restaurant.error) throw new Error(`No se pudo buscar el restaurante: ${restaurant.error.message}`);
  if (!restaurant.data) return "unknown_restaurant";

  const customer = await db
    .from("customers")
    .upsert(
      {
        restaurant_id: restaurant.data.id,
        wa_id: msg.waId,
        phone10: toPhone10(msg.waId),
        // Leaving name out of the row keeps the stored one when WhatsApp sends no profile.
        ...(msg.profileName ? { name: msg.profileName } : {}),
      },
      { onConflict: "restaurant_id,wa_id" },
    )
    .select("id")
    .single();
  if (customer.error) throw new Error(`No se pudo guardar el cliente: ${customer.error.message}`);

  const { error } = await db.from("messages").insert({
    restaurant_id: restaurant.data.id,
    customer_id: customer.data.id,
    direction: "in",
    actor: "customer",
    kind: msg.kind,
    body: msg.text ?? "",
    wa_message_id: msg.waMessageId,
  });
  if (!error) return "saved";
  if (error.code === UNIQUE_VIOLATION) return "duplicate";
  throw new Error(`No se pudo guardar el mensaje: ${error.message}`);
}

/**
 * Keeps the owner's WhatsApp-app reply in the thread and pauses the bot for
 * that customer. An unknown number is ignored so Meta does not retry forever.
 */
export async function saveOwnerEcho(echo: OwnerEcho): Promise<void> {
  const db = adminDb();
  const restaurant = await db
    .from("restaurants")
    .select("id")
    .eq("wa_phone_number_id", echo.phoneNumberId)
    .maybeSingle();
  if (restaurant.error) throw new Error(`No se pudo buscar el restaurante: ${restaurant.error.message}`);
  if (!restaurant.data) return;

  const customer = await db
    .from("customers")
    .upsert(
      { restaurant_id: restaurant.data.id, wa_id: echo.customerWaId, phone10: toPhone10(echo.customerWaId) },
      { onConflict: "restaurant_id,wa_id" },
    )
    .select("id, bot_paused_manual")
    .single();
  if (customer.error) throw new Error(`No se pudo guardar el cliente: ${customer.error.message}`);

  const inserted = await db.from("messages").insert({
    restaurant_id: restaurant.data.id,
    customer_id: customer.data.id,
    direction: "out",
    actor: "owner",
    kind: echo.kind,
    body: echo.text ?? "",
    wa_message_id: echo.waMessageId,
  });
  if (inserted.error && inserted.error.code !== UNIQUE_VIOLATION) {
    throw new Error(`No se pudo guardar la respuesta del dueño: ${inserted.error.message}`);
  }

  const until = new Date(Date.now() + botPauseMinutes() * 60_000).toISOString();
  const { error } = await db
    .from("customers")
    .update({
      bot_paused_until: until,
      bot_pause_reason: customer.data.bot_paused_manual ? "panel" : "owner_reply",
    })
    .eq("id", customer.data.id);
  if (error) throw new Error(`No se pudo pausar el bot: ${error.message}`);
}
