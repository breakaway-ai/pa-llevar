import { modelMessageSchema } from "ai";
import { z } from "zod";
import { adminDb } from "@/lib/db/admin";
import type { BotRepo } from "./handle";

const storedTurn = z.array(modelMessageSchema).min(1);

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
        .select("id, name, wa_phone_number_id, table_count, bot_tone")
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
          tableCount: restaurant.data.table_count,
          tone: restaurant.data.bot_tone,
        },
        customerId: customer.data.id,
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

    async isLatestInbound(customerId, waMessageId) {
      const { data, error } = await db
        .from("messages")
        .select("wa_message_id")
        .eq("customer_id", customerId)
        .eq("direction", "in")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) fail("No se pudo leer el último mensaje", error);
      // Without a stored message there is nothing newer to wait for.
      return !data || data.wa_message_id === waMessageId;
    },

    async menuSentSince(customerId, since) {
      const { count, error } = await db
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("customer_id", customerId)
        .eq("direction", "out")
        .eq("kind", "image")
        .like("body", "Este es el menú de hoy%")
        .gte("created_at", since.toISOString());
      if (error) fail("No se pudo revisar si ya se mandó el menú", error);
      return (count ?? 0) > 0;
    },

    async hasReplyAfter(customerId, waMessageId) {
      const inbound = await db
        .from("messages")
        .select("created_at")
        .eq("customer_id", customerId)
        .eq("wa_message_id", waMessageId)
        .maybeSingle();
      if (inbound.error) fail("No se pudo leer el mensaje", inbound.error);
      if (!inbound.data) return false;
      const { count, error } = await db
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("customer_id", customerId)
        .eq("direction", "out")
        .eq("kind", "text")
        .gt("created_at", inbound.data.created_at);
      if (error) fail("No se pudo revisar si ya se contestó", error);
      return (count ?? 0) > 0;
    },

    async claimTurn(customerId, owner) {
      const { data, error } = await db.rpc("claim_bot_lock", {
        p_customer: customerId,
        p_owner: owner,
        p_stale_seconds: 50,
      });
      if (error) fail("No se pudo tomar el turno del cliente", error);
      return data === true;
    },

    async releaseTurn(customerId, owner) {
      const { error } = await db.rpc("release_bot_lock", { p_customer: customerId, p_owner: owner });
      if (error) fail("No se pudo soltar el turno del cliente", error);
    },

    async history(customerId, limit) {
      const { data, error } = await db
        .from("messages")
        .select("direction, body, actor, created_at, model_messages")
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) fail("No se pudo leer la conversación", error);
      return data
        .reverse()
        .map((m) => ({
          role: m.direction === "in" ? ("user" as const) : ("assistant" as const),
          text: m.actor === "owner" ? `[La dueña contestó por WhatsApp]: ${m.body}` : m.body,
          at: m.created_at,
          // Payment, thank-you, menu and QR texts are stored as the bot but have no model turn.
          automatic: m.direction === "out" && m.actor === "bot" && m.model_messages == null,
          // A turn saved by an older SDK, or by hand, falls back to its text.
          messages: m.model_messages ? storedTurn.safeParse(m.model_messages).data : undefined,
        }));
    },

    async recentOrders(customerId, limit) {
      const orders = await db
        .from("orders")
        .select("id, number, status, total_cents, created_at, paid_at")
        .eq("customer_id", customerId)
        .neq("status", "draft")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (orders.error) fail("No se pudieron leer los pedidos del cliente", orders.error);
      if (orders.data.length === 0) return [];
      const items = await db
        .from("order_items")
        .select("order_id, dish_name, qty, notes")
        .in(
          "order_id",
          orders.data.map((o) => o.id),
        );
      if (items.error) fail("No se pudieron leer los platillos de los pedidos", items.error);
      return orders.data.map((o) => ({
        number: o.number,
        status: o.status,
        totalCents: o.total_cents,
        createdAt: o.created_at,
        paidAt: o.paid_at,
        items: items.data
          .filter((i) => i.order_id === o.id)
          .map((i) => (i.notes ? `${i.qty} ${i.dish_name} (${i.notes})` : `${i.qty} ${i.dish_name}`)),
      }));
    },

    async isPaused(customerId, now) {
      const { data, error } = await db
        .from("customers")
        .select("bot_paused_manual, bot_paused_until")
        .eq("id", customerId)
        .maybeSingle();
      if (error) fail("No se pudo leer la pausa del bot", error);
      if (!data) return false;
      if (data.bot_paused_manual) return true;
      return !!data.bot_paused_until && new Date(data.bot_paused_until).getTime() > now.getTime();
    },

    async saveOutbound(p) {
      const { error } = await db.from("messages").insert({
        restaurant_id: p.restaurantId,
        customer_id: p.customerId,
        direction: "out",
        actor: "bot",
        kind: p.kind,
        body: p.body,
        wa_message_id: p.waMessageId,
        model_messages: p.modelMessages ?? null,
      });
      if (error) fail("No se pudo guardar el mensaje enviado", error);
    },
  };
}
