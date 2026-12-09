import { randomUUID } from "node:crypto";
import type { Charge, Customer, MenuDish, Order, OrderLine, OrdersRepo, Restaurant } from "./repo";

/** In-memory OrdersRepo for tests. Mirrors the database rules the service relies on. */
export function memoryOrdersRepo(seed: {
  restaurants: Restaurant[];
  customers: Customer[];
  menus: { restaurantId: string; businessDay: string; menuId: string; dishes: MenuDish[] }[];
  now?: () => Date;
}) {
  const orders: Order[] = [];
  const lines = new Map<string, OrderLine[]>();
  const charges: Charge[] = [];
  const outbound: { customerId: string; kind: string; body: string }[] = [];
  const uploads: string[] = [];

  const repo: OrdersRepo = {
    async getRestaurant(id) {
      return seed.restaurants.find((r) => r.id === id) ?? null;
    },
    async getCustomer(id) {
      return seed.customers.find((c) => c.id === id) ?? null;
    },
    async currentMenu(restaurantId, businessDay) {
      const menu = seed.menus.find((m) => m.restaurantId === restaurantId && m.businessDay === businessDay);
      return menu ? { menuId: menu.menuId, dishes: menu.dishes } : null;
    },
    async findOrder(restaurantId, customerId, status) {
      const found = orders.find(
        (o) => o.restaurantId === restaurantId && o.customerId === customerId && o.status === status,
      );
      return found ? { ...found } : null;
    },
    async getOrder(id) {
      const found = orders.find((o) => o.id === id);
      return found ? { ...found } : null;
    },
    async createDraft(p) {
      const number = Math.max(0, ...orders.filter((o) => o.restaurantId === p.restaurantId).map((o) => o.number)) + 1;
      const order: Order = {
        id: randomUUID(),
        ...p,
        number,
        service: null,
        tableLabel: null,
        status: "draft",
        totalCents: 0,
        createdAt: seed.now?.() ?? new Date(),
      };
      orders.push(order);
      return { ...order };
    },
    async saveDraft(orderId, p) {
      const order = orders.find((o) => o.id === orderId)!;
      order.menuId = p.menuId;
      order.service = p.service;
      order.tableLabel = p.tableLabel;
      order.totalCents = p.totalCents;
      if (p.createdAt) order.createdAt = p.createdAt;
      lines.set(orderId, p.lines);
    },
    async getLines(orderId) {
      return lines.get(orderId) ?? [];
    },
    async moveOrder(orderId, from, to) {
      const order = orders.find((o) => o.id === orderId);
      if (!order || !from.includes(order.status)) return false;
      const clash = orders.some(
        (o) =>
          o.id !== order.id &&
          o.restaurantId === order.restaurantId &&
          o.customerId === order.customerId &&
          o.status === to &&
          (to === "draft" || to === "awaiting_payment"),
      );
      if (clash) throw new Error("unique violation");
      order.status = to;
      return true;
    },
    async createCharge(p) {
      const charge: Charge = { id: randomUUID(), status: "pending", ...p };
      charges.push(charge);
      return { ...charge };
    },
    async getCharge(id) {
      const found = charges.find((c) => c.id === id);
      return found ? { ...found } : null;
    },
    async setChargeStatus(id, status) {
      const charge = charges.find((c) => c.id === id);
      if (charge) charge.status = status;
    },
    async expiredPendingCharges(restaurantId, now) {
      return charges
        .filter((c) => c.status === "pending" && c.expiresAt.getTime() < now.getTime())
        .filter((c) => orders.find((o) => o.id === c.orderId)?.restaurantId === restaurantId)
        .map((c) => ({ ...c }));
    },
    async hasPendingCharge(orderId) {
      return charges.some((c) => c.orderId === orderId && c.status === "pending");
    },
    async awaitingWithoutPendingCharge(restaurantId) {
      return orders
        .filter((o) => o.restaurantId === restaurantId && o.status === "awaiting_payment")
        .filter((o) => !charges.some((c) => c.orderId === o.id && c.status === "pending"))
        .map((o) => o.id);
    },
    async uploadQr(chargeId) {
      const url = `https://storage.test/menus/qr/${chargeId}.png`;
      uploads.push(url);
      return url;
    },
    async saveOutbound(p) {
      outbound.push({ customerId: p.customerId, kind: p.kind, body: p.body });
    },
  };

  return { repo, restaurants: seed.restaurants, menus: seed.menus, orders, lines, charges, outbound, uploads };
}
