"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { BoardOrder } from "@/lib/panel/queries";
import { OrderCard } from "../order-card";
import { useLiveRefresh } from "../use-live-refresh";
import { markDelivered, reconcile, simulateCodiPayment } from "./actions";

const RECONCILE_EVERY_MS = 30_000;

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

  return (
    <section className="flex flex-col gap-3" aria-busy={pending}>
      {soundOn ? (
        <p className="text-sm text-stone-600" aria-live="polite">
          🔔 Sonido activado. {toPrepare === 0 ? "Sin pedidos por entregar." : `Por entregar: ${toPrepare}.`}
        </p>
      ) : (
        <button
          type="button"
          onClick={enableSound}
          className="h-12 rounded-2xl border-2 border-orange-300 bg-white font-semibold text-orange-800"
        >
          🔔 Activar sonido de pago
        </button>
      )}

      {mockPay ? (
        <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Modo de pago simulado. «Simular pago CoDi» confirma el cobro sin banco.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      {orders.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-stone-600">
          Todavía no hay pedidos hoy. En cuanto un cliente pida por WhatsApp aparece aquí, sin recargar.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {orders.map((order) => (
            <li key={order.id}>
              <OrderCard order={order}>
                {order.status === "paid" ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => deliver(order.id)}
                    className="h-11 rounded-xl bg-green-700 px-4 font-semibold text-white disabled:opacity-60"
                  >
                    Marcar entregado
                  </button>
                ) : null}
                {mockPay && order.status === "awaiting_payment" ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => simulate(order.id)}
                    className="h-11 rounded-xl bg-amber-500 px-4 font-semibold text-amber-950 disabled:opacity-60"
                  >
                    Simular pago CoDi
                  </button>
                ) : null}
              </OrderCard>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
