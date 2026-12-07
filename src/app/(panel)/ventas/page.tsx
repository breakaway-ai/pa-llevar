import Link from "next/link";
import { requireRestaurant } from "@/lib/auth";
import { IconChart } from "@/components/icons";
import { EmptyState, PageHeader, Stat } from "@/components/ui";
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
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Ventas"
        lede="Solo cuentan pedidos pagados. El día cierra a medianoche, hora de la Ciudad de México."
      />

      <nav aria-label="Periodo" className="grid grid-cols-2 gap-1 rounded-2xl border border-line bg-papel p-1 sm:max-w-sm">
        {RANGES.map((r) => {
          const active = r.key === range.key;
          return (
            <Link
              key={r.key}
              href={`/ventas?rango=${r.key}`}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center justify-center rounded-xl px-3 text-sm font-extrabold transition-colors duration-150 ${
                active ? "bg-barro text-papel" : "text-cacao-suave hover:bg-crema hover:text-barro-deep"
              }`}
            >
              {r.label}
            </Link>
          );
        })}
      </nav>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Stat className="col-span-2 lg:col-span-1" featured label="Cobrado con CoDi" value={formatMXN(summary.totalCents)} />
        <Stat label="Pedidos pagados" value={String(summary.orders)} />
        <Stat label="Ticket promedio" value={formatMXN(summary.averageCents)} />
      </dl>

      <div className="grid items-start gap-5 xl:grid-cols-2">
      {summary.byDay.length > 1 ? (
        <section className="card p-4 md:p-5" aria-labelledby="por-dia">
          <h2 id="por-dia" className="mb-3 font-display text-xl font-semibold text-barro-deep">
            Por día
          </h2>
          <ul className="flex flex-col gap-3">
            {summary.byDay.map((d) => (
              <li key={d.day} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-2 text-sm">
                <span className="font-semibold text-cacao-suave capitalize">{formatDayLabel(d.day)}</span>
                <span className="h-3 overflow-hidden rounded-full bg-maiz" aria-hidden>
                  <span className="block h-full rounded-full bg-barro" style={{ width: `${(d.totalCents / best) * 100}%` }} />
                </span>
                <span className="text-right font-bold tabular-nums">{formatMXN(d.totalCents)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {summary.topDishes.length === 0 ? (
        <EmptyState
          title="Todavía no hay ventas en este periodo"
          icon={<IconChart className="size-7" />}
          action={{ href: "/pedidos", label: "Ver pedidos de hoy" }}
        >
          Cuando un cliente pague con CoDi, el platillo se suma aquí.
        </EmptyState>
      ) : (
        <section className="card p-4 md:p-5" aria-labelledby="mas-vendido">
          <h2 id="mas-vendido" className="mb-3 font-display text-xl font-semibold text-barro-deep">
            Lo más vendido
          </h2>
          <ol className="flex flex-col gap-3">
            {summary.topDishes.map((dish, index) => (
              <li key={dish.name}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate font-bold">
                    <span className="mr-1 text-barro">{index + 1}.</span>
                    {dish.name}
                  </span>
                  <span className="flex shrink-0 gap-3 text-sm tabular-nums">
                    <span className="text-cacao-suave">{dish.qty === 1 ? "1 vendido" : `${dish.qty} vendidos`}</span>
                    <span className="font-bold">{formatMXN(dish.totalCents)}</span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-maiz" aria-hidden>
                  <div className="h-full rounded-full bg-barro" style={{ width: `${(dish.qty / mostSold) * 100}%` }} />
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
      </div>
    </div>
  );
}
