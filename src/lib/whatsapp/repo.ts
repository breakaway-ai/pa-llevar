import { adminDb } from "@/lib/db/admin";
import { toPhone10 } from "@/lib/domain/phone";
import type { InboundMessage, SaveResult } from "./inbound";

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
    kind: msg.kind,
    body: msg.text ?? "",
    wa_message_id: msg.waMessageId,
  });
  if (!error) return "saved";
  if (error.code === UNIQUE_VIOLATION) return "duplicate";
  throw new Error(`No se pudo guardar el mensaje: ${error.message}`);
}
