import type { OrdersRepo } from "./repo";

/** What the owner can do to an order from the web panel. */
export function createOrdersPanel(deps: { repo: Pick<OrdersRepo, "getOrder" | "moveOrder"> }) {
  return {
    /** Hands a paid order over to the customer. Resolves to false when it was already delivered. */
    async markDelivered(restaurantId: string, orderId: string): Promise<boolean> {
      const order = await deps.repo.getOrder(orderId);
      if (!order || order.restaurantId !== restaurantId) throw new Error("No autorizado");
      if (order.status === "delivered") return false;
      if (order.status !== "paid" || !(await deps.repo.moveOrder(orderId, ["paid"], "delivered"))) {
        throw new Error("El pedido no está pagado");
      }
      return true;
    },

    /** Voids an open tab without charging it. */
    async closeTab(restaurantId: string, orderId: string): Promise<boolean> {
      const order = await deps.repo.getOrder(orderId);
      if (!order || order.restaurantId !== restaurantId) throw new Error("No autorizado");
      if (order.status !== "on_account") throw new Error("Esa cuenta ya no está abierta");
      return deps.repo.moveOrder(orderId, ["on_account"], "cancelled");
    },
  };
}

export type OrdersPanel = ReturnType<typeof createOrdersPanel>;
