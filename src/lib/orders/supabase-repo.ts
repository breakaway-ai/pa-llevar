import { adminDb } from "@/lib/db/admin";
import type { ChargeRow, OrderRow } from "@/lib/db/types";
import type { Charge, Order, OrdersRepo } from "./repo";

const UNIQUE_VIOLATION = "23505";
const QR_BUCKET = "menus";

function fail(what: string, error: { message: string }): never {
  throw new Error(`${what}: ${error.message}`);
}

function toOrder(row: OrderRow): Order {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    customerId: row.customer_id,
    menuId: row.menu_id,
    number: row.number,
    service: row.service,
    tableLabel: row.table_label,
    status: row.status,
    totalCents: row.total_cents,
    createdAt: new Date(row.created_at),
  };
}

function toCharge(row: ChargeRow): Charge {
  return {
    id: row.id,
    orderId: row.order_id,
    kind: row.kind,
    transactionId: row.pey_transaction_id,
    qrId: row.pey_qr_id,
    amountCents: row.amount_cents,
    status: row.status,
    expiresAt: new Date(row.expires_at),
  };
}

/** Supabase-backed storage for the orders service. Uses the service role. */
export function supabaseOrdersRepo(): OrdersRepo {
  const db = adminDb();

  return {
    async getRestaurant(id) {
      const { data, error } = await db.from("restaurants").select("*").eq("id", id).maybeSingle();
      if (error) fail("No se pudo leer el restaurante", error);
      return data
        ? {
            id: data.id,
            name: data.name,
            waPhoneNumberId: data.wa_phone_number_id,
            bankAccountId: data.pey_bank_account_id,
            thankOnDelivery: data.thank_on_delivery,
            googleReviewUrl: data.google_review_url,
            tableCount: data.table_count,
          }
        : null;
    },

    async getCustomer(id) {
      const { data, error } = await db.from("customers").select("*").eq("id", id).maybeSingle();
      if (error) fail("No se pudo leer el cliente", error);
      return data ? { id: data.id, waId: data.wa_id, phone10: data.phone10 } : null;
    },

    async currentMenu(restaurantId, businessDay) {
      const menu = await db
        .from("menus")
        .select("id")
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
        dishes: dishes.data.map((d) => ({
          id: d.id,
          name: d.name,
          priceCents: d.price_cents,
          available: d.available,
        })),
      };
    },

    async findOrder(restaurantId, customerId, status) {
      const { data, error } = await db
        .from("orders")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .eq("customer_id", customerId)
        .eq("status", status)
        .maybeSingle();
      if (error) fail("No se pudo buscar el pedido", error);
      return data ? toOrder(data) : null;
    },

    async getOrder(id) {
      const { data, error } = await db.from("orders").select("*").eq("id", id).maybeSingle();
      if (error) fail("No se pudo leer el pedido", error);
      return data ? toOrder(data) : null;
    },

    async createDraft(p) {
      // The number is reserved in its own transaction, so a concurrent order can take
      // it first; the unique (restaurant_id, number) constraint catches that and we retry.
      for (let attempt = 0; attempt < 5; attempt++) {
        const next = await db.rpc("next_order_number", { p_restaurant: p.restaurantId });
        if (next.error) fail("No se pudo numerar el pedido", next.error);
        const { data, error } = await db
          .from("orders")
          .insert({
            restaurant_id: p.restaurantId,
            customer_id: p.customerId,
            menu_id: p.menuId,
            number: next.data,
          })
          .select("*")
          .single();
        if (!error) return toOrder(data);
        if (error.code !== UNIQUE_VIOLATION) fail("No se pudo crear el pedido", error);
        // Another request may have just created this customer's draft.
        const existing = await this.findOrder(p.restaurantId, p.customerId, "draft");
        if (existing) return existing;
      }
      throw new Error("No se pudo crear el pedido: demasiados intentos");
    },

    async saveDraft(orderId, p) {
      const order = await db
        .from("orders")
        .update({
          menu_id: p.menuId,
          service: p.service,
          table_label: p.tableLabel,
          total_cents: p.totalCents,
          ...(p.createdAt ? { created_at: p.createdAt.toISOString() } : {}),
        })
        .eq("id", orderId)
        .eq("status", "draft");
      if (order.error) fail("No se pudo actualizar el pedido", order.error);
      const cleared = await db.from("order_items").delete().eq("order_id", orderId);
      if (cleared.error) fail("No se pudieron reemplazar los platillos del pedido", cleared.error);
      if (p.lines.length === 0) return;
      const inserted = await db.from("order_items").insert(
        p.lines.map((l) => ({
          order_id: orderId,
          dish_id: l.dishId,
          dish_name: l.name,
          unit_price_cents: l.unitPriceCents,
          qty: l.qty,
          notes: l.notes,
        })),
      );
      if (inserted.error) fail("No se pudieron guardar los platillos del pedido", inserted.error);
    },

    async getLines(orderId) {
      const { data, error } = await db.from("order_items").select("*").eq("order_id", orderId).order("created_at");
      if (error) fail("No se pudieron leer los platillos del pedido", error);
      return data.map((r) => ({
        dishId: r.dish_id ?? "",
        name: r.dish_name,
        unitPriceCents: r.unit_price_cents,
        qty: r.qty,
        notes: r.notes,
      }));
    },

    async moveOrder(orderId, from, to, paidAt) {
      const { data, error } = await db
        .from("orders")
        .update({ status: to, ...(paidAt ? { paid_at: paidAt.toISOString() } : {}) })
        .eq("id", orderId)
        .in("status", from)
        .select("id");
      if (error) fail("No se pudo cambiar el estado del pedido", error);
      return data.length > 0;
    },

    async createCharge(p) {
      const { data, error } = await db
        .from("charges")
        .insert({
          order_id: p.orderId,
          kind: p.kind,
          pey_transaction_id: p.transactionId,
          pey_qr_id: p.qrId,
          amount_cents: p.amountCents,
          expires_at: p.expiresAt.toISOString(),
        })
        .select("*")
        .single();
      if (error) fail("No se pudo guardar el cobro", error);
      return toCharge(data);
    },

    async getCharge(id) {
      const { data, error } = await db.from("charges").select("*").eq("id", id).maybeSingle();
      if (error) fail("No se pudo leer el cobro", error);
      return data ? toCharge(data) : null;
    },

    async setChargeStatus(id, status, paidAt) {
      const { error } = await db
        .from("charges")
        .update({ status, ...(paidAt ? { paid_at: paidAt.toISOString() } : {}) })
        .eq("id", id);
      if (error) fail("No se pudo actualizar el cobro", error);
    },

    async expiredPendingCharges(restaurantId, now) {
      const orders = await db
        .from("orders")
        .select("id")
        .eq("restaurant_id", restaurantId)
        .eq("status", "awaiting_payment");
      if (orders.error) fail("No se pudieron leer los pedidos por cobrar", orders.error);
      if (orders.data.length === 0) return [];
      const { data, error } = await db
        .from("charges")
        .select("*")
        .in(
          "order_id",
          orders.data.map((o) => o.id),
        )
        .eq("status", "pending")
        .lt("expires_at", now.toISOString());
      if (error) fail("No se pudieron leer los cobros vencidos", error);
      return data.map(toCharge);
    },

    async awaitingWithoutPendingCharge(restaurantId) {
      const orders = await db
        .from("orders")
        .select("id")
        .eq("restaurant_id", restaurantId)
        .eq("status", "awaiting_payment");
      if (orders.error) fail("No se pudieron leer los pedidos por cobrar", orders.error);
      if (orders.data.length === 0) return [];
      const ids = orders.data.map((o) => o.id);
      const pending = await db.from("charges").select("order_id").in("order_id", ids).eq("status", "pending");
      if (pending.error) fail("No se pudieron leer los cobros pendientes", pending.error);
      const withCharge = new Set(pending.data.map((c) => c.order_id));
      return ids.filter((id) => !withCharge.has(id));
    },

    async hasPendingCharge(orderId) {
      const { data, error } = await db
        .from("charges")
        .select("id")
        .eq("order_id", orderId)
        .eq("status", "pending")
        .limit(1);
      if (error) fail("No se pudieron leer los cobros del pedido", error);
      return data.length > 0;
    },

    async uploadQr(chargeId, png) {
      const path = `qr/${chargeId}.png`;
      const { error } = await db.storage.from(QR_BUCKET).upload(path, png, { contentType: "image/png", upsert: true });
      if (error) fail("No se pudo subir el QR", error);
      return db.storage.from(QR_BUCKET).getPublicUrl(path).data.publicUrl;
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
      });
      if (error) fail("No se pudo guardar el mensaje enviado", error);
    },
  };
}
