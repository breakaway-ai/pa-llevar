import { adminDb } from "@/lib/db/admin";
import { addDays, businessDay, businessDayStart } from "@/lib/domain/time";
import { customerLabel } from "@/lib/panel/queries";

export type PaidOrder = {
  paidAt: string;
  totalCents: number;
  items: { name: string; qty: number; unitPriceCents: number }[];
};

export type SalesSummary = {
  totalCents: number;
  orders: number;
  averageCents: number;
  /** One entry per day of the range, including days without sales. */
  byDay: { day: string; totalCents: number }[];
  topDishes: { name: string; qty: number; totalCents: number }[];
};

export type SalesSource = {
  /** Orders that were paid (status paid or delivered) with from <= paid_at < to. */
  paidOrders(restaurantId: string, from: Date, to: Date): Promise<PaidOrder[]>;
};

const TOP_DISHES = 5;

export function createSales(source: SalesSource) {
  return {
    /** Sales between two business days, both included. Days are Mexico City days of `paid_at`. */
    async salesSummary(restaurantId: string, range: { from: string; to: string }): Promise<SalesSummary> {
      const paid = await source.paidOrders(
        restaurantId,
        businessDayStart(range.from),
        businessDayStart(addDays(range.to, 1)),
      );

      const perDay = new Map<string, number>();
      for (let day = range.from; day <= range.to; day = addDays(day, 1)) perDay.set(day, 0);
      const dishes = new Map<string, { name: string; qty: number; totalCents: number }>();
      let totalCents = 0;

      for (const order of paid) {
        totalCents += order.totalCents;
        const day = businessDay(new Date(order.paidAt));
        perDay.set(day, (perDay.get(day) ?? 0) + order.totalCents);
        for (const item of order.items) {
          const dish = dishes.get(item.name) ?? { name: item.name, qty: 0, totalCents: 0 };
          dish.qty += item.qty;
          dish.totalCents += item.qty * item.unitPriceCents;
          dishes.set(item.name, dish);
        }
      }

      return {
        totalCents,
        orders: paid.length,
        averageCents: paid.length === 0 ? 0 : Math.round(totalCents / paid.length),
        byDay: [...perDay].map(([day, cents]) => ({ day, totalCents: cents })).sort((a, b) => a.day.localeCompare(b.day)),
        topDishes: [...dishes.values()]
          .sort((a, b) => b.qty - a.qty || b.totalCents - a.totalCents)
          .slice(0, TOP_DISHES),
      };
    },
  };
}

const supabaseSource: SalesSource = {
  async paidOrders(restaurantId, from, to) {
    const orders = await adminDb()
      .from("orders")
      .select("id, total_cents, paid_at")
      .eq("restaurant_id", restaurantId)
      .in("status", ["paid", "delivered"])
      .gte("paid_at", from.toISOString())
      .lt("paid_at", to.toISOString());
    if (orders.error) throw new Error(`No se pudieron leer las ventas: ${orders.error.message}`);
    if (orders.data.length === 0) return [];

    const items = await adminDb()
      .from("order_items")
      .select("order_id, dish_name, qty, unit_price_cents")
      .in("order_id", orders.data.map((o) => o.id));
    if (items.error) throw new Error(`No se pudieron leer las ventas: ${items.error.message}`);

    return orders.data.map((order) => ({
      paidAt: order.paid_at!,
      totalCents: order.total_cents,
      items: items.data
        .filter((item) => item.order_id === order.id)
        .map((item) => ({ name: item.dish_name, qty: item.qty, unitPriceCents: item.unit_price_cents })),
    }));
  },
};

/** Sales summary read from Supabase. Server only. */
export function salesSummary(restaurantId: string, range: { from: string; to: string }): Promise<SalesSummary> {
  return createSales(supabaseSource).salesSummary(restaurantId, range);
}

export type CustomerStats = {
  id: string;
  name: string;
  phone: string | null;
  orders: number;
  spentCents: number;
  lastOrderAt: string | null;
};

/** Every customer who has written, with what they have paid for. Best customers first. */
export async function customerStats(restaurantId: string): Promise<CustomerStats[]> {
  const [customers, orders] = await Promise.all([
    adminDb().from("customers").select("id, name, phone10, wa_id").eq("restaurant_id", restaurantId),
    adminDb()
      .from("orders")
      .select("customer_id, total_cents, paid_at")
      .eq("restaurant_id", restaurantId)
      .in("status", ["paid", "delivered"]),
  ]);
  if (customers.error) throw new Error(`No se pudieron leer los clientes: ${customers.error.message}`);
  if (orders.error) throw new Error(`No se pudieron leer los clientes: ${orders.error.message}`);

  return customers.data
    .map((row) => {
      const own = orders.data.filter((o) => o.customer_id === row.id);
      return {
        ...customerLabel(row),
        orders: own.length,
        spentCents: own.reduce((sum, o) => sum + o.total_cents, 0),
        lastOrderAt: own.reduce<string | null>((last, o) => (o.paid_at && (!last || o.paid_at > last) ? o.paid_at : last), null),
      };
    })
    .sort((a, b) => b.spentCents - a.spentCents || b.orders - a.orders || a.name.localeCompare(b.name));
}
