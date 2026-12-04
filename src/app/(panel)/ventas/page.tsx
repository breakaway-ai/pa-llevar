import Link from "next/link";
import { requireRestaurant } from "@/lib/auth";
import { formatMXN } from "@/lib/domain/money";
import { addDays, businessDay, formatDayLabel } from "@/lib/domain/time";
import { salesSummary } from "@/lib/sales/queries";

export const metadata = { title: "Ventas · Pa' llevar" };

const RANGES = [
  { key: "hoy", label: "Hoy", days: 1 },
  { key: "7d", label: "Últimos 7 días", days: 7 },
] as const;

export default async function SalesPage({ searchParams }: PageProps<"/ventas">) {
  const { restaurant } = await requireRestaurant();
  const { rango } = await searchParams;
  const range = RANGES.find((r) => r.key === rango) ?? RANGES[0];
  const today = businessDay();
  const summary = await salesSummary(restaurant.id, { from: addDays(today, 1 - range.days), to: today });
  const best = Math.max(1, ...summary.byDay.map((d) => d.totalCents));
  const mostSold = Math.max(1, ...summary.topDishes.map((d) => d.qty));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-orange-950">Ventas</h1>

      <nav aria-label="Periodo" className="flex gap-2">
        {RANGES.map((r) => (
          <Link
            key={r.key}
            href={`/ventas?rango=${r.key}`}
            aria-current={r.key === range.key ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              r.key === range.key ? "bg-orange-700 text-white" : "bg-white text-stone-700"
            }`}
          >
            {r.label}
          </Link>
        ))}
      </nav>

      <dl className="grid grid-cols-3 gap-2">
        <Figure label="Cobrado con CoDi" value={formatMXN(summary.totalCents)} />
        <Figure label="Pedidos pagados" value={String(summary.orders)} />
        <Figure label="Ticket promedio" value={formatMXN(summary.averageCents)} />
      </dl>

      {summary.byDay.length > 1 ? (
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-semibold">Por día</h2>
          <ul className="flex flex-col gap-2">
            {summary.byDay.map((d) => (
              <li key={d.day} className="grid grid-cols-[3.5rem_1fr_5.5rem] items-center gap-2 text-sm">
                <span className="capitalize text-stone-600">{formatDayLabel(d.day)}</span>
                <span className="h-4 overflow-hidden rounded-full bg-orange-100" aria-hidden>
                  <span
                    className="block h-full rounded-full bg-orange-600"
                    style={{ width: `${(d.totalCents / best) * 100}%` }}
                  />
                </span>
                <span className="text-right font-semibold tabular-nums">{formatMXN(d.totalCents)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 font-semibold">Lo más vendido</h2>
        {summary.topDishes.length === 0 ? (
          <p className="text-stone-600">Todavía no hay ventas en este periodo.</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {summary.topDishes.map((dish) => (
              <li key={dish.name}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate font-medium">{dish.name}</span>
                  <span className="shrink-0 text-sm tabular-nums text-stone-600">
                    {dish.qty} · {formatMXN(dish.totalCents)}
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-orange-100" aria-hidden>
                  <div className="h-full rounded-full bg-orange-600" style={{ width: `${(dish.qty / mostSold) * 100}%` }} />
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className="text-center text-xs text-stone-500">Solo cuentan pedidos pagados. El día cierra a medianoche.</p>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse rounded-2xl bg-white p-3 shadow-sm">
      <dt className="text-xs text-stone-500">{label}</dt>
      <dd className="truncate text-xl font-bold tabular-nums text-orange-950">{value}</dd>
    </div>
  );
}
