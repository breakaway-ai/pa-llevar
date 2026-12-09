"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireRestaurant } from "@/lib/auth";
import { adminDb } from "@/lib/db/admin";
import { peyMode } from "@/lib/env";
import { orders, ordersPanel } from "@/lib/orders";
import { deliverMockPayment } from "@/lib/pey/mock";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function markDelivered(orderId: string): Promise<ActionResult> {
  const { restaurant } = await requireRestaurant();
  try {
    // The thank-you goes out after the response, so the board moves at once.
    if (await ordersPanel().markDelivered(restaurant.id, orderId)) after(() => orders().thankForDelivery(orderId));
  } catch (err) {
    console.error("[panel/pedidos]", err);
    return { ok: false, error: err instanceof Error ? err.message : "Algo salió mal" };
  }
  revalidatePath("/pedidos");
  return { ok: true };
}

/** Confirms the pending CoDi charge with a signed webhook. Only exists in mock mode. */
export async function simulateCodiPayment(orderId: string): Promise<ActionResult> {
  if (peyMode() !== "mock") return { ok: false, error: "Los cobros simulados están apagados." };
  const { restaurant } = await requireRestaurant();
  const order = await adminDb()
    .from("orders")
    .select("id")
    .eq("id", orderId)
    .eq("restaurant_id", restaurant.id)
    .maybeSingle();
  if (order.error || !order.data) return { ok: false, error: "No encontré ese pedido." };

  const charge = await adminDb()
    .from("charges")
    .select("kind, pey_transaction_id, pey_qr_id, amount_cents")
    .eq("order_id", orderId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (charge.error) return { ok: false, error: "No se pudo leer el cobro." };
  if (!charge.data) return { ok: false, error: "Este pedido no tiene un cobro pendiente." };

  const res = await deliverMockPayment({
    kind: charge.data.kind,
    transactionId: charge.data.pey_transaction_id,
    qrId: charge.data.pey_qr_id,
    amountCents: charge.data.amount_cents,
  });
  const body = (await res.json().catch(() => null)) as { result?: string } | null;
  if (!res.ok || body?.result !== "paid") {
    return { ok: false, error: "No se pudo simular el pago." };
  }
  revalidatePath("/pedidos");
  return { ok: true };
}

/** Sends one CoDi charge for an open tab. The kitchen already has the dishes. */
export async function chargeTab(orderId: string): Promise<ActionResult> {
  const { restaurant } = await requireRestaurant();
  const order = await adminDb()
    .from("orders")
    .select("customer_id, status")
    .eq("id", orderId)
    .eq("restaurant_id", restaurant.id)
    .maybeSingle();
  if (order.error || !order.data) return { ok: false, error: "No encontré esa cuenta." };
  if (order.data.status !== "on_account") return { ok: false, error: "Esa cuenta ya no está abierta." };
  try {
    const result = await orders().confirmAndCharge({
      restaurantId: restaurant.id,
      customerId: order.data.customer_id,
    });
    if (result.status === "charged" || result.status === "already_pending") {
      revalidatePath("/pedidos");
      return { ok: true };
    }
    if (result.status === "no_mexican_phone") {
      return { ok: false, error: "Este número no puede recibir el cobro. Pídele que pague con QR." };
    }
    if (result.status === "stale") return { ok: false, error: "El menú cambió. Hay que armar la cuenta otra vez." };
    if (result.status === "pey_error") return { ok: false, error: "No se pudo mandar el cobro. Intenta de nuevo." };
    return { ok: false, error: "La cuenta todavía no se puede cobrar." };
  } catch (err) {
    console.error("[panel/pedidos] chargeTab", err);
    return { ok: false, error: "No se pudo cobrar la cuenta." };
  }
}

/** Closes an open tab without charging it. */
export async function closeTab(orderId: string): Promise<ActionResult> {
  const { restaurant } = await requireRestaurant();
  try {
    await ordersPanel().closeTab(restaurant.id, orderId);
  } catch (err) {
    console.error("[panel/pedidos] closeTab", err);
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo cerrar la cuenta." };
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
