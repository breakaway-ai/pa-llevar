"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { IconBell, IconReceipt } from "@/components/icons";
import { Alert, EmptyState } from "@/components/ui";
import type { BoardOrder } from "@/lib/panel/queries";
import { OrderCard } from "../order-card";
import { useLiveRefresh } from "../use-live-refresh";
import { markDelivered, reconcile, simulateCodiPayment } from "./actions";

const RECONCILE_EVERY_MS = 30_000;

function kitchenStatus(toPrepare: number, waiting: number): string {
  const prepare =
    toPrepare === 0 ? "Sin pedidos por entregar." : toPrepare === 1 ? "1 pedido por entregar." : `${toPrepare} pedidos por entregar.`;
  if (waiting === 0) return prepare;
  return `${prepare} ${waiting === 1 ? "1 esperando pago." : `${waiting} esperando pago.`}`;
}

/** Two rising notes, synthesized so there is no audio file to load. */
function chime(audio: AudioContext) {
  const start = audio.currentTime;
  for (const [i, frequency] of [880, 1318.5].entries()) {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const at = start + i * 0.18;
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.4, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.55);
  }
}

export function LiveOrders({
  restaurantId,
  orders,
  mockPay = false,
}: {
  restaurantId: string;
  orders: BoardOrder[];
  mockPay?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const known = useRef<Map<string, BoardOrder["status"]> | null>(null);

  useLiveRefresh("orders", `restaurant_id=eq.${restaurantId}`);

  // Also covers a dropped Realtime connection: the board is never more than 30 s behind.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void reconcile().then(() => router.refresh());
    }, RECONCILE_EVERY_MS);
    return () => clearInterval(timer);
  }, [router]);

  // Ring when an order that was not paid on the previous render is paid now.
  useEffect(() => {
    const before = known.current;
    known.current = new Map(orders.map((order) => [order.id, order.status]));
    if (!before) return;
    const newlyPaid = orders.some((order) => order.status === "paid" && before.get(order.id) !== "paid");
    if (newlyPaid && audio.current) chime(audio.current);
  }, [orders]);

  // Browsers only allow sound after a tap, so the owner turns it on once.
  function enableSound() {
    audio.current ??= new AudioContext();
    void audio.current.resume();
    chime(audio.current);
    setSoundOn(true);
  }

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

  const toPrepare = orders.filter((order) => order.status === "paid").length;
  const waiting = orders.filter((order) => order.status === "awaiting_payment").length;
  const status = kitchenStatus(toPrepare, waiting);

  // Grouped for reading only; each column keeps the order the server sent (oldest first).
  const columns = [
    { key: "entregar", title: "Por entregar", empty: "Nada por entregar.", match: ["paid"] },
    { key: "pago", title: "Esperando pago", empty: "Nadie está esperando pago.", match: ["awaiting_payment"] },
    { key: "cerrados", title: "Cerrados", empty: "Todavía no se cierra ningún pedido.", match: ["delivered", "expired", "cancelled"] },
  ].map((column) => ({ ...column, orders: orders.filter((order) => column.match.includes(order.status)) }));

  function actions(order: BoardOrder) {
    return (
      <>
        {order.status === "paid" ? (
          <button type="button" disabled={pending} onClick={() => deliver(order.id)} className="btn btn-cilantro">
            Marcar entregado
          </button>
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
      <div className="flex flex-col gap-3 rounded-2xl bg-cilantro-soft p-3 sm:flex-row sm:items-center sm:justify-between sm:pl-4">
        <p className="text-sm font-semibold text-cilantro" aria-live="polite">
          {soundOn ? `Sonido activado. ${status}` : status}
        </p>
        {soundOn ? null : (
          <button type="button" onClick={enableSound} className="btn btn-secondary btn-sm w-full sm:w-auto">
            <IconBell className="size-5" />
            Activar sonido de pago
          </button>
        )}
      </div>

      {mockPay ? <p className="notice">Modo de pago simulado. «Simular pago CoDi» confirma el cobro sin banco.</p> : null}

      {error ? <Alert>{error}</Alert> : null}

      {orders.length === 0 ? (
        <EmptyState
          title="La cocina está en calma"
          icon={<IconReceipt className="size-7" />}
          action={{ href: "/menu", label: "Armar el menú de hoy" }}
        >
          Cuando un cliente pida por WhatsApp, el pedido aparece aquí al momento. Si todavía no publicas el menú, empieza
          con una foto del pizarrón.
        </EmptyState>
      ) : (
        <div className="grid gap-x-5 gap-y-7 md:grid-cols-2 xl:grid-cols-3">
          {columns.map((column) => (
            <section
              key={column.key}
              aria-labelledby={`col-${column.key}`}
              className={`flex min-w-0 flex-col gap-3 ${column.key === "cerrados" ? "md:col-span-2 xl:col-span-1" : ""}`}
            >
              <h2 id={`col-${column.key}`} className="flex items-center gap-2 font-display text-xl font-semibold text-barro-deep">
                {column.title}
                <span className="badge bg-papel font-sans text-cacao tabular-nums ring-1 ring-line">{column.orders.length}</span>
              </h2>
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
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
