import Link from "next/link";
import { requireRestaurant } from "@/lib/auth";
import { IconChart } from "@/components/icons";
import { EmptyState, PageHeader } from "@/components/ui";
import { formatMXN } from "@/lib/domain/money";
import { addDays, businessDay, formatDayLabel } from "@/lib/domain/time";
import { salesSummary } from "@/lib/sales/queries";

export const metadata = { title: "Ventas · Pa' llevar" };

const RANGES = [
  { key: "hoy", label: "Hoy", hero: "Cobrado hoy con CoDi", days: 1 },
  { key: "7d", label: "Últimos 7 días", hero: "Cobrado en 7 días con CoDi", days: 7 },
] as const;

/** "$1,250" or "$1.3 mil": short enough to sit above a column on a phone. */
function shortMXN(cents: number): string {
  const pesos = cents / 100;
  if (pesos < 1000) return `$${Math.round(pesos)}`;
  return `$${(pesos / 1000).toFixed(pesos < 10_000 ? 1 : 0)} mil`;
}

export default async function SalesPage({ searchParams }: PageProps<"/ventas">) {
  const { restaurant } = await requireRestaurant();
  const { rango } = await searchParams;
  const range = RANGES.find((r) => r.key === rango) ?? RANGES[0];
  const today = businessDay();
  const summary = await salesSummary(restaurant.id, { from: addDays(today, 1 - range.days), to: today });

  const hasSales = summary.totalCents > 0;
  const bestDay = summary.byDay.reduce((a, b) => (b.totalCents > a.totalCents ? b : a), summary.byDay[0]);
  const best = Math.max(1, bestDay?.totalCents ?? 0);
  const mostSold = Math.max(1, ...summary.topDishes.map((d) => d.qty));
  const showChart = hasSales && summary.byDay.length > 1;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
        <PageHeader
          title="Ventas"
          lede="Solo cuentan pedidos pagados. El día cierra a medianoche, hora de la Ciudad de México."
        />
        <nav
          aria-label="Periodo"
          className="grid shrink-0 grid-cols-2 gap-1 rounded-2xl border border-line bg-papel p-1 shadow-card sm:max-w-sm lg:w-80"
        >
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
      </div>

      {/* The till: what came in, then how it came in. */}
      <section
        aria-label="Resumen"
        className="on-barro relative isolate grid animate-rise overflow-hidden rounded-[1.75rem] bg-barro-deep text-papel shadow-lift lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-20 -z-10 size-72 rounded-full bg-[radial-gradient(circle,var(--color-adobe)_0%,transparent_70%)] opacity-70"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-28 -left-16 -z-10 size-64 rounded-full border-[28px] border-barro opacity-60"
        />
        <div className="flex flex-col gap-2 p-5 md:p-7">
          <p className="text-sm font-bold text-maiz">{range.hero}</p>
          <p className="font-display text-hero font-semibold tracking-tight tabular-nums">{formatMXN(summary.totalCents)}</p>
          {showChart && bestDay ? (
            <p className="mt-2 w-fit rounded-full bg-maiz px-3 py-1 text-sm font-extrabold text-maiz-deep">
              Mejor día: <span className="capitalize">{formatDayLabel(bestDay.day)}</span>, {formatMXN(bestDay.totalCents)}
            </p>
          ) : null}
        </div>
        <dl className="grid grid-cols-2 border-t border-papel/15 lg:grid-cols-1 lg:border-t-0 lg:border-l">
          <div className="flex flex-col-reverse justify-end gap-1 border-r border-papel/15 p-5 md:px-7 lg:justify-center lg:border-r-0 lg:border-b">
            <dt className="text-sm font-bold text-maiz">Pedidos pagados</dt>
            <dd className="font-display text-figure font-semibold tabular-nums">{summary.orders}</dd>
          </div>
          <div className="flex flex-col-reverse justify-end gap-1 p-5 md:px-7 lg:justify-center">
            <dt className="text-sm font-bold text-maiz">Ticket promedio</dt>
            <dd className="font-display text-figure font-semibold tabular-nums">{formatMXN(summary.averageCents)}</dd>
          </div>
        </dl>
      </section>

      {!hasSales ? (
        <EmptyState
          title="Todavía no hay ventas en este periodo"
          icon={<IconChart className="size-7" />}
          action={{ href: "/pedidos", label: "Ver pedidos de hoy" }}
        >
          Cuando un cliente pague con CoDi, el dinero y el platillo se suman aquí.
        </EmptyState>
      ) : (
        <div className={`grid items-start gap-5 ${showChart ? "xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]" : ""}`}>
          {showChart ? (
            <section className="card p-4 md:p-6" aria-labelledby="por-dia">
              <h2 id="por-dia" className="font-display text-xl font-semibold text-barro-deep">
                Por día
              </h2>
              <p className="mt-0.5 text-sm text-cacao-suave">La columna más alta es tu mejor día.</p>
              <ol className="mt-5 grid h-56 grid-cols-7 items-end gap-1.5 border-b-2 border-line sm:gap-3 md:h-64">
                {summary.byDay.map((d, index) => {
                  const isBest = d.day === bestDay?.day;
                  const height = d.totalCents === 0 ? 0 : Math.max(6, (d.totalCents / best) * 100);
                  return (
                    <li key={d.day} className="flex h-full min-w-0 flex-col items-center justify-end gap-1.5">
                      <span className="sr-only">
                        {formatDayLabel(d.day)}: {formatMXN(d.totalCents)}
                      </span>
                      {d.totalCents > 0 ? (
                        <span
                          aria-hidden
                          className={`text-[0.7rem] font-extrabold whitespace-nowrap tabular-nums sm:text-xs ${isBest ? "text-barro-deep" : "text-cacao-suave"}`}
                        >
                          {shortMXN(d.totalCents)}
                        </span>
                      ) : null}
                      <span
                        aria-hidden
                        style={{ height: d.totalCents === 0 ? undefined : `${height}%`, animationDelay: `${index * 45}ms` }}
                        className={`block w-full max-w-14 origin-bottom animate-grow rounded-t-xl ${
                          d.totalCents === 0 ? "h-1.5 rounded-xl bg-maiz" : isBest ? "bg-barro-deep" : "bg-adobe"
                        }`}
                      />
                    </li>
                  );
                })}
              </ol>
              <ol aria-hidden className="mt-2 grid grid-cols-7 gap-1.5 sm:gap-3">
                {summary.byDay.map((d) => (
                  <li
                    key={d.day}
                    className={`text-center text-xs capitalize sm:text-sm ${d.day === today ? "font-extrabold text-barro-deep" : "font-semibold text-cacao-suave"}`}
                  >
                    {d.day === today ? "Hoy" : formatDayLabel(d.day)}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <section className="card p-4 md:p-6" aria-labelledby="mas-vendido">
            <h2 id="mas-vendido" className="font-display text-xl font-semibold text-barro-deep">
              Lo más vendido
            </h2>
            <ol className="mt-4 flex flex-col">
              {summary.topDishes.map((dish, index) => (
                <li
                  key={dish.name}
                  className={`grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 ${index > 0 ? "border-t border-line" : ""}`}
                >
                  <span
                    aria-hidden
                    className={`flex size-10 items-center justify-center rounded-full font-display text-lg font-semibold ${
                      index === 0 ? "bg-barro-deep text-maiz" : "bg-maiz text-barro-deep"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="sr-only">Lugar {index + 1}: </span>
                    <span className="line-clamp-2 font-bold leading-snug">{dish.name}</span>
                    <span className="block text-sm text-cacao-suave tabular-nums">
                      {dish.qty === 1 ? "1 vendido" : `${dish.qty} vendidos`}
                    </span>
                  </span>
                  <span className="font-display text-lg font-semibold tabular-nums">{formatMXN(dish.totalCents)}</span>
                  <span aria-hidden className="col-start-2 col-end-4 h-1.5 overflow-hidden rounded-full bg-crema">
                    <span
                      className={`block h-full origin-left animate-stretch rounded-full ${index === 0 ? "bg-barro-deep" : "bg-adobe"}`}
                      style={{ width: `${(dish.qty / mostSold) * 100}%`, animationDelay: `${index * 60}ms` }}
                    />
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </div>
  );
}
