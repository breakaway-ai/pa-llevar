import { expect, it } from "vitest";
import { memoryOrdersRepo } from "./memory-repo";
import { createOrdersPanel } from "./panel";

async function setup(status: "awaiting_payment" | "paid") {
  const store = memoryOrdersRepo({
    restaurants: [
      { id: "rest-1", name: "Fonda Doña Mary", waPhoneNumberId: null, bankAccountId: null, codiStatus: null, accountHolderName: null, clabeLast4: null },
      { id: "rest-2", name: "Otra fonda", waPhoneNumberId: null, bankAccountId: null, codiStatus: null, accountHolderName: null, clabeLast4: null },
    ],
    customers: [{ id: "cust-ana", waId: "5215512345678", phone10: "5512345678" }],
    menus: [],
  });
  const order = await store.repo.createDraft({ restaurantId: "rest-1", customerId: "cust-ana", menuId: "menu-1" });
  await store.repo.moveOrder(order.id, ["draft"], "awaiting_payment");
  if (status === "paid") await store.repo.moveOrder(order.id, ["awaiting_payment"], "paid");
  return { store, orderId: order.id, panel: createOrdersPanel({ repo: store.repo }) };
}

it("marks a paid order as delivered", async () => {
  const { store, orderId, panel } = await setup("paid");
  await panel.markDelivered("rest-1", orderId);
  expect(store.orders[0].status).toBe("delivered");
});

it("refuses to deliver an order that is not paid", async () => {
  const { store, orderId, panel } = await setup("awaiting_payment");
  await expect(panel.markDelivered("rest-1", orderId)).rejects.toThrow("El pedido no está pagado");
  expect(store.orders[0].status).toBe("awaiting_payment");
});

it("refuses to touch another restaurant's order", async () => {
  const { store, orderId, panel } = await setup("paid");
  await expect(panel.markDelivered("rest-2", orderId)).rejects.toThrow("No autorizado");
  await expect(panel.markDelivered("rest-1", "missing")).rejects.toThrow("No autorizado");
  expect(store.orders[0].status).toBe("paid");
});

it("marks a counter order paid in cash", async () => {
  const { store, orderId, panel } = await setup("awaiting_payment");
  store.orders[0].status = "pay_at_counter";
  await panel.markPaidInCash("rest-1", orderId);
  expect(store.orders[0].status).toBe("paid");
});

it("refuses to take cash for an order that is not at the counter", async () => {
  const { orderId, panel } = await setup("paid");
  await expect(panel.markPaidInCash("rest-1", orderId)).rejects.toThrow("no se paga en la caja");
});
