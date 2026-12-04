import { adminDb } from "@/lib/db/admin";
import type { BotPauseReason, MessageActor, OrderStatus, ServiceKind } from "@/lib/db/types";
import { businessDay, businessDayStart } from "@/lib/domain/time";

// Read models for the owner's panel. Every query is scoped by restaurant id, which the
// caller gets from requireRestaurant(). The hand-written database types declare no
// relationships, so related rows are fetched separately and joined here.

export type CustomerLabel = { id: string; name: string; phone: string | null };

export type BoardOrder = {
  id: string;
  number: number;
  status: Exclude<OrderStatus, "draft">;
  service: ServiceKind | null;
  tableLabel: string | null;
  totalCents: number;
  createdAt: string;
  customer: CustomerLabel;
  items: { name: string; qty: number; notes: string | null }[];
};

export type ConversationSummary = {
  customer: CustomerLabel;
  lastBody: string;
  lastKind: string;
  lastDirection: "in" | "out";
  lastActor: MessageActor | null;
  lastAt: string;
  paused: boolean;
};

export type ThreadMessage = {
  id: string;
  direction: "in" | "out";
  actor: MessageActor | null;
  kind: string;
  body: string;
  createdAt: string;
};

export type PauseState = {
  manual: boolean;
  until: string | null;
  reason: BotPauseReason | null;
  paused: boolean;
};

export function isBotPaused(
  row: { bot_paused_manual: boolean; bot_paused_until: string | null },
  now = new Date(),
): boolean {
  if (row.bot_paused_manual) return true;
  return !!row.bot_paused_until && new Date(row.bot_paused_until).getTime() > now.getTime();
}

function fail(what: string, message: string): never {
  throw new Error(`No se pudieron leer ${what}: ${message}`);
}

/** "55 1234 5678" for a ten digit Mexican number. */
export function prettyPhone(phone10: string): string {
  return `${phone10.slice(0, 2)} ${phone10.slice(2, 6)} ${phone10.slice(6)}`;
}

export function customerLabel(row: { id: string; name: string | null; phone10: string | null; wa_id: string }): CustomerLabel {
  const phone = row.phone10 ? prettyPhone(row.phone10) : `+${row.wa_id}`;
  return { id: row.id, name: row.name?.trim() || phone, phone };
}

async function customersById(restaurantId: string, ids: string[]): Promise<Map<string, CustomerLabel>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await adminDb()
    .from("customers")
    .select("id, name, phone10, wa_id")
    .eq("restaurant_id", restaurantId)
    .in("id", ids);
  if (error) fail("los clientes", error.message);
  return new Map(data.map((row) => [row.id, customerLabel(row)]));
}

const UNKNOWN: Omit<CustomerLabel, "id"> = { name: "Cliente", phone: null };

/** Orders of the given orders rows, with customer and items attached. */
export async function attachDetails(
  restaurantId: string,
  rows: {
    id: string;
    number: number;
    status: OrderStatus;
    service: ServiceKind | null;
    table_label: string | null;
    total_cents: number;
    created_at: string;
    customer_id: string;
  }[],
): Promise<BoardOrder[]> {
  if (rows.length === 0) return [];
  const [customers, items] = await Promise.all([
    customersById(restaurantId, [...new Set(rows.map((r) => r.customer_id))]),
    adminDb()
      .from("order_items")
      .select("order_id, dish_name, qty, notes, created_at")
      .in("order_id", rows.map((r) => r.id))
      .order("created_at"),
  ]);
  if (items.error) fail("los platillos", items.error.message);
  return rows.map((row) => ({
    id: row.id,
    number: row.number,
    status: row.status as BoardOrder["status"],
    service: row.service,
    tableLabel: row.table_label,
    totalCents: row.total_cents,
    createdAt: row.created_at,
    customer: customers.get(row.customer_id) ?? { id: row.customer_id, ...UNKNOWN },
    items: items.data
      .filter((item) => item.order_id === row.id)
      .map((item) => ({ name: item.dish_name, qty: item.qty, notes: item.notes })),
  }));
}

const ORDER_COLUMNS = "id, number, status, service, table_label, total_cents, created_at, customer_id";

/** Today's orders, newest first. Drafts are still being put together and are left out. */
export async function todaysOrders(restaurantId: string, now: Date = new Date()): Promise<BoardOrder[]> {
  const { data, error } = await adminDb()
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("restaurant_id", restaurantId)
    .neq("status", "draft")
    .gte("created_at", businessDayStart(businessDay(now)).toISOString())
    .order("created_at", { ascending: false });
  if (error) fail("los pedidos", error.message);
  return attachDetails(restaurantId, data);
}

/** All non-draft orders of one customer, newest first. */
export async function customerOrders(restaurantId: string, customerId: string): Promise<BoardOrder[]> {
  const { data, error } = await adminDb()
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("restaurant_id", restaurantId)
    .eq("customer_id", customerId)
    .neq("status", "draft")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) fail("los pedidos", error.message);
  return attachDetails(restaurantId, data);
}

/** One row per customer who has written, most recent conversation first. */
export async function conversations(restaurantId: string): Promise<ConversationSummary[]> {
  const { data, error } = await adminDb()
    .from("messages")
    .select("customer_id, direction, kind, body, created_at, actor")
    .eq("restaurant_id", restaurantId)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) fail("las conversaciones", error.message);

  const latest = new Map<string, (typeof data)[number]>();
  for (const message of data) if (!latest.has(message.customer_id)) latest.set(message.customer_id, message);
  const ids = [...latest.keys()];
  const customers = await customersById(restaurantId, ids);
  const pauses = new Map<string, boolean>();
  if (ids.length > 0) {
    const pauseRows = await adminDb()
      .from("customers")
      .select("id, bot_paused_manual, bot_paused_until")
      .eq("restaurant_id", restaurantId)
      .in("id", ids);
    if (pauseRows.error) fail("las conversaciones", pauseRows.error.message);
    for (const row of pauseRows.data) pauses.set(row.id, isBotPaused(row));
  }
  return [...latest.values()].map((message) => ({
    customer: customers.get(message.customer_id) ?? { id: message.customer_id, ...UNKNOWN },
    lastBody: message.body,
    lastKind: message.kind,
    lastDirection: message.direction,
    lastActor: message.actor,
    lastAt: message.created_at,
    paused: pauses.get(message.customer_id) ?? false,
  }));
}

export async function getCustomer(restaurantId: string, customerId: string): Promise<CustomerLabel | null> {
  return (await customersById(restaurantId, [customerId])).get(customerId) ?? null;
}

/** The last 200 messages with a customer, oldest first. */
export async function thread(restaurantId: string, customerId: string): Promise<ThreadMessage[]> {
  const { data, error } = await adminDb()
    .from("messages")
    .select("id, direction, actor, kind, body, created_at")
    .eq("restaurant_id", restaurantId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) fail("los mensajes", error.message);
  return data.reverse().map((m) => ({
    id: m.id,
    direction: m.direction,
    actor: m.actor,
    kind: m.kind,
    body: m.body,
    createdAt: m.created_at,
  }));
}

export async function conversationPause(restaurantId: string, customerId: string): Promise<PauseState | null> {
  const { data, error } = await adminDb()
    .from("customers")
    .select("bot_paused_manual, bot_paused_until, bot_pause_reason")
    .eq("restaurant_id", restaurantId)
    .eq("id", customerId)
    .maybeSingle();
  if (error) fail("la pausa", error.message);
  if (!data) return null;
  return {
    manual: data.bot_paused_manual,
    until: data.bot_paused_until,
    reason: data.bot_pause_reason,
    paused: isBotPaused(data),
  };
}

/** Ids come from the URL; anything that is not a uuid would make Postgres raise. */
export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
