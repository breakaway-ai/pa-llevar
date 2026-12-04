"use server";

import { revalidatePath } from "next/cache";
import { requireRestaurant } from "@/lib/auth";
import { orders, ordersPanel } from "@/lib/orders";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function markDelivered(orderId: string): Promise<ActionResult> {
  const { restaurant } = await requireRestaurant();
  try {
    await ordersPanel().markDelivered(restaurant.id, orderId);
  } catch (err) {
    console.error("[panel/pedidos]", err);
    return { ok: false, error: err instanceof Error ? err.message : "Algo salió mal" };
  }
  revalidatePath("/pedidos");
  return { ok: true };
}

/** Expires charges whose time ran out, so the board never shows a stale "Esperando pago". */
export async function reconcile(): Promise<void> {
  const { restaurant } = await requireRestaurant();
  try {
    await orders().reconcileExpired(restaurant.id);
  } catch (err) {
    console.error("[panel/pedidos] reconcile", err);
  }
}
