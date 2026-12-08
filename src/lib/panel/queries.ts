import { adminDb } from "@/lib/db/admin";
import type { BotPauseReason, MessageActor, OrderStatus, ServiceKind } from "@/lib/db/types";
import { businessDay, businessDayStart } from "@/lib/domain/time";
import {
  ORDER_PAGE_SIZE,
  THREAD_PAGE_SIZE,
  LIST_PAGE_SIZE,
  clampPage,
  emptyPage,
  pageCount,
  pageRange,
  type Page,
} from "./page";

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

/** Paid and delivered totals for the customer header. The ticket list itself is paged. */
export async function customerSpend(
  restaurantId: string,
  customerId: string,
): Promise<{ orders: number; spentCents: number }> {
  const { data, error } = await adminDb()
    .from("orders")
    .select("total_cents")
    .eq("restaurant_id", restaurantId)
    .eq("customer_id", customerId)
    .in("status", ["paid", "delivered"]);
  if (error) fail("los pedidos", error.message);
  return {
    orders: data.length,
    spentCents: data.reduce((sum, row) => sum + row.total_cents, 0),
  };
}

/** One page of a customer's non-draft orders, newest first. */
export async function customerOrders(
  restaurantId: string,
  customerId: string,
  page: number,
): Promise<Page<BoardOrder>> {
  const db = adminDb();
  const counted = await db
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("restaurant_id", restaurantId)
    .eq("customer_id", customerId)
    .neq("status", "draft");
  if (counted.error) fail("los pedidos", counted.error.message);
  const total = counted.count ?? 0;
  if (total === 0) return emptyPage();
  const safePage = clampPage(page, total, ORDER_PAGE_SIZE);
  const { from, to } = pageRange(safePage, ORDER_PAGE_SIZE);
  const { data, error } = await db
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("restaurant_id", restaurantId)
    .eq("customer_id", customerId)
    .neq("status", "draft")
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) fail("los pedidos", error.message);
  return {
    items: await attachDetails(restaurantId, data),
    page: safePage,
    pages: pageCount(total, ORDER_PAGE_SIZE),
    total,
  };
}

/**
 * One page of conversations, newest first. The latest message of each customer
 * lives on the customer row (see 0006), so this does not scan the message log.
 */
export async function conversationPage(restaurantId: string, page: number): Promise<Page<ConversationSummary>> {
  const db = adminDb();
  const counted = await db
    .from("customers")
    .select("id", { count: "exact", head: true })
    .eq("restaurant_id", restaurantId)
    .not("last_message_at", "is", null);
  if (counted.error) fail("las conversaciones", counted.error.message);
  const total = counted.count ?? 0;
  if (total === 0) return emptyPage();
  const safePage = clampPage(page, total, LIST_PAGE_SIZE);
  const { from, to } = pageRange(safePage, LIST_PAGE_SIZE);
  const { data, error } = await db
    .from("customers")
    .select(
      "id, name, phone10, wa_id, bot_paused_manual, bot_paused_until, last_message_at, last_message_body, last_message_kind, last_message_direction, last_message_actor",
    )
    .eq("restaurant_id", restaurantId)
    .not("last_message_at", "is", null)
    .order("last_message_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);
  if (error) fail("las conversaciones", error.message);
  return {
    items: data.map((row) => ({
      customer: customerLabel(row),
      lastBody: row.last_message_body ?? "",
      lastKind: row.last_message_kind ?? "text",
      lastDirection: row.last_message_direction === "out" ? "out" : "in",
      lastActor: row.last_message_actor,
      lastAt: row.last_message_at ?? "",
      paused: isBotPaused(row),
    })),
    page: safePage,
    pages: pageCount(total, LIST_PAGE_SIZE),
    total,
  };
}

export async function getCustomer(restaurantId: string, customerId: string): Promise<CustomerLabel | null> {
  return (await customersById(restaurantId, [customerId])).get(customerId) ?? null;
}

export type ThreadPage = { messages: ThreadMessage[]; hasOlder: boolean };

/**
 * One page of a chat, oldest first within the page. Without `before`, this is
 * the latest page. `before` is the oldest instant already shown, and the next
 * page is strictly older than that.
 */
export async function thread(
  restaurantId: string,
  customerId: string,
  opts: { before?: string } = {},
): Promise<ThreadPage> {
  let query = adminDb()
    .from("messages")
    .select("id, direction, actor, kind, body, created_at")
    .eq("restaurant_id", restaurantId)
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(THREAD_PAGE_SIZE + 1);
  if (opts.before) query = query.lt("created_at", opts.before);
  const { data, error } = await query;
  if (error) fail("los mensajes", error.message);
  const hasOlder = data.length > THREAD_PAGE_SIZE;
  return {
    messages: data.slice(0, THREAD_PAGE_SIZE).reverse().map((m) => ({
      id: m.id,
      direction: m.direction,
      actor: m.actor,
      kind: m.kind,
      body: m.body,
      createdAt: m.created_at,
    })),
    hasOlder,
  };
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

/** Whether a menu is published for today's business day in Mexico City. */
export async function hasPublishedMenuToday(restaurantId: string, now: Date = new Date()): Promise<boolean> {
  const { data, error } = await adminDb()
    .from("menus")
    .select("id")
    .eq("restaurant_id", restaurantId)
    .eq("status", "published")
    .eq("business_day", businessDay(now))
    .limit(1)
    .maybeSingle();
  if (error) fail("el menú", error.message);
  return data !== null;
}

/** Ids come from the URL; anything that is not a uuid would make Postgres raise. */
export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
