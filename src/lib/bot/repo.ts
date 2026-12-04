import { adminDb } from "@/lib/db/admin";
import type { BotRepo } from "./handle";

function fail(what: string, error: { message: string }): never {
  throw new Error(`${what}: ${error.message}`);
}

/** Supabase-backed storage for the bot. Uses the service role. */
export function supabaseBotRepo(): BotRepo {
  const db = adminDb();
  return {
    async resolve(msg) {
      const restaurant = await db
        .from("restaurants")
        .select("id, name, wa_phone_number_id")
        .eq("wa_phone_number_id", msg.phoneNumberId)
        .maybeSingle();
      if (restaurant.error) fail("No se pudo buscar el restaurante", restaurant.error);
      if (!restaurant.data?.wa_phone_number_id) return null;
      const customer = await db
        .from("customers")
        .select("id")
        .eq("restaurant_id", restaurant.data.id)
        .eq("wa_id", msg.waId)
        .maybeSingle();
      if (customer.error) fail("No se pudo buscar el cliente", customer.error);
      if (!customer.data) return null;
      return {
        restaurant: {
          id: restaurant.data.id,
          name: restaurant.data.name,
          waPhoneNumberId: restaurant.data.wa_phone_number_id,
        },
        customerId: customer.data.id,
      };
    },

    async loadPublishedMenu(restaurantId, businessDay) {
      const menu = await db
        .from("menus")
        .select("id, image_url")
        .eq("restaurant_id", restaurantId)
        .eq("business_day", businessDay)
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (menu.error) fail("No se pudo leer el menú", menu.error);
      if (!menu.data) return null;
      const dishes = await db.from("dishes").select("*").eq("menu_id", menu.data.id).order("position");
      if (dishes.error) fail("No se pudieron leer los platillos", dishes.error);
      return {
        menuId: menu.data.id,
        imageUrl: menu.data.image_url,
        dishes: dishes.data.map((d) => ({
          id: d.id,
          name: d.name,
          description: d.description,
          priceCents: d.price_cents,
          available: d.available,
        })),
      };
    },

    async countRecentInbound(customerId, since, exceptWaMessageId) {
      const { count, error } = await db
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("customer_id", customerId)
        .eq("direction", "in")
        .gte("created_at", since.toISOString())
        .neq("wa_message_id", exceptWaMessageId);
      if (error) fail("No se pudieron contar los mensajes recientes", error);
      return count ?? 0;
    },

    async history(customerId, limit) {
      const { data, error } = await db
        .from("messages")
        .select("direction, body")
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) fail("No se pudo leer la conversación", error);
      return data
        .reverse()
        .map((m) => ({ role: m.direction === "in" ? ("user" as const) : ("assistant" as const), text: m.body }));
    },

    async saveOutbound(p) {
      const { error } = await db.from("messages").insert({
        restaurant_id: p.restaurantId,
        customer_id: p.customerId,
        direction: "out",
        kind: p.kind,
        body: p.body,
        wa_message_id: p.waMessageId,
      });
      if (error) fail("No se pudo guardar el mensaje enviado", error);
    },
  };
}
