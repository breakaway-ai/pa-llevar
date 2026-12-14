"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { IconBack, IconReceipt } from "@/components/icons";
import { Alert, EmptyState } from "@/components/ui";
import type { BoardOrder } from "@/lib/panel/queries";
import { OrderCard } from "../order-card";
import { useLiveRefresh } from "../use-live-refresh";
import { markDelivered, markPaidInCash, reconcile, simulateCodiPayment } from "./actions";

const RECONCILE_EVERY_MS = 30_000;

function kitchenStatus(toPrepare: number, waiting: number, atCounter: number): string {
  const prepare =
    toPrepare === 0 ? "Sin pedidos por entregar." : toPrepare === 1 ? "1 pedido por entregar." : `${toPrepare} pedidos por entregar.`;
  const counter =
    atCounter === 0 ? "" : atCounter === 1 ? " 1 se paga en la caja." : ` ${atCounter} se pagan en la caja.`;
  if (waiting === 0) return `${prepare}${counter}`;
  return `${waiting === 1 ? "1 pedido esperando pago." : `${waiting} pedidos esperando pago.`}${counter} ${prepare}`;
}

export function LiveOrders({
  restaurantId,
  orders,
  mockPay = false,
  menuPublished = false,
}: {
  restaurantId: string;
  orders: BoardOrder[];
  mockPay?: boolean;
  /** Today's menu is already published, so the empty kitchen should not ask to build it. */
  menuPublished?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  useLiveRefresh("orders", `restaurant_id=eq.${restaurantId}`);

  // Also covers a dropped Realtime connection: the board is never more than 30 s behind.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void reconcile().then(() => router.refresh());
    }, RECONCILE_EVERY_MS);
    return () => clearInterval(timer);
  }, [router]);

  function deliver(orderId: string) {
    setError(null);
    startTransition(async () => {
      const result = await markDelivered(orderId);
      if (!result.ok) setError(result.error);
    });
  }

  function simulate(orderId: string) {
    setError(null);
    startTransition(async () => {
      const result = await simulateCodiPayment(orderId);
      if (!result.ok) setError(result.error);
    });
  }

  function cash(orderId: string) {
    setError(null);
    startTransition(async () => {
      const result = await markPaidInCash(orderId);
      if (!result.ok) setError(result.error);
    });
  }

  const toPrepare = orders.filter((order) => order.status === "paid").length;
  const atCounter = orders.filter((order) => order.status === "pay_at_counter").length;
  const waiting = orders.filter((order) => order.status === "awaiting_payment" || order.status === "pay_at_counter").length;
  const status = kitchenStatus(toPrepare, waiting, atCounter);

  // Grouped for reading only; each column keeps the order the server sent (oldest first).
  const columns = [
    { key: "pago", title: "Esperando pago", empty: "Nadie está esperando pago.", match: ["awaiting_payment", "pay_at_counter"] },
    { key: "entregar", title: "Por entregar", empty: "Nada por entregar.", match: ["paid"] },
    { key: "cerrados", title: "Cerrados", empty: "Todavía no se cierra ningún pedido.", match: ["delivered", "expired", "cancelled"] },
  ].map((column) => ({
    ...column,
    orders: orders.filter((order) => (column.match as BoardOrder["status"][]).includes(order.status)),
  }));

  function actions(order: BoardOrder) {
    return (
      <>
        {order.status === "paid" ? (
          <button type="button" disabled={pending} onClick={() => deliver(order.id)} className="btn btn-cilantro">
            Marcar entregado
          </button>
        ) : null}
        {order.status === "pay_at_counter" ? (
          <>
            <p className="text-sm text-cacao-suave">Se paga en la caja, al recoger.</p>
            <button type="button" disabled={pending} onClick={() => cash(order.id)} className="btn btn-primary">
              Cobrado en efectivo
            </button>
          </>
        ) : null}
        {mockPay && order.status === "awaiting_payment" ? (
          <button type="button" disabled={pending} onClick={() => simulate(order.id)} className="btn btn-maiz">
            Simular pago CoDi
          </button>
        ) : null}
      </>
    );
  }

  return (
    <section className="flex flex-col gap-4" aria-busy={pending}>
      {/* Not shown: the column counts say it. Screen readers still hear new and paid orders. */}
      <p className="sr-only" aria-live="polite">
        {status}
      </p>

      {error ? <Alert>{error}</Alert> : null}

      {orders.length === 0 ? (
        <EmptyState
          title="La cocina está en calma"
          icon={<IconReceipt className="size-7" />}
          action={menuPublished ? undefined : { href: "/menu", label: "Armar el menú de hoy" }}
        >
          {menuPublished
            ? "El menú de hoy ya está publicado. Cuando un cliente pida por WhatsApp, el pedido aparece aquí al momento."
            : "Cuando un cliente pida por WhatsApp, el pedido aparece aquí al momento. Si todavía no publicas el menú, empieza con una foto del pizarrón."}
        </EmptyState>
      ) : (
        <div className="grid gap-x-5 gap-y-7 md:grid-cols-2 xl:grid-cols-3">
          {columns.map((column) => (
            <details
              key={column.key}
              open
              className={`group min-w-0 ${column.key === "cerrados" ? "md:col-span-2 xl:col-span-1" : ""}`}
            >
              <summary className="tap -mx-2 flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-2 [&::-webkit-details-marker]:hidden">
                <h2 className="flex flex-1 items-center gap-2 font-display text-xl font-semibold text-barro-deep">
                  {column.title}
                  <span className="badge bg-papel font-sans text-cacao tabular-nums ring-1 ring-line">{column.orders.length}</span>
                </h2>
                <IconBack
                  className="size-5 rotate-90 text-cacao-suave transition-[rotate] duration-200 ease-salida group-open:-rotate-90"
                />
              </summary>
              <div className="mt-3">
                {column.orders.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-line px-4 py-5 text-sm text-cacao-suave">{column.empty}</p>
                ) : (
                  <ul
                    className={`grid gap-3 ${column.key === "cerrados" ? "md:grid-cols-2 xl:grid-cols-1" : ""}`}
                  >
                    {column.orders.map((order) => (
                      <li key={order.id} className="min-w-0">
                        <OrderCard order={order}>{actions(order)}</OrderCard>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
