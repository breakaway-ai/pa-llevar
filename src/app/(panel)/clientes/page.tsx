import Link from "next/link";
import { requireRestaurant } from "@/lib/auth";
import { IconPeople } from "@/components/icons";
import { Avatar, EmptyState, PageHeader, Pager } from "@/components/ui";
import { formatMXN } from "@/lib/domain/money";
import { parsePage } from "@/lib/panel/page";
import { customerStatsPage } from "@/lib/sales/queries";

export const metadata = { title: "Clientes · Pa' llevar" };

export default async function CustomersPage({ searchParams }: PageProps<"/clientes">) {
  const { restaurant } = await requireRestaurant();
  const { pagina } = await searchParams;
  const customers = await customerStatsPage(restaurant.id, parsePage(pagina));
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Clientes"
        lede="Quien te escribe queda guardado, con lo que ha pedido y cuánto ha gastado."
      />
      {customers.total === 0 ? (
        <EmptyState
          title="Todavía no hay clientes"
          icon={<IconPeople className="size-7" />}
          action={{ href: "/menu", label: "Publicar el menú de hoy" }}
        >
          Cada persona que le escriba al bot se guarda aquí. Sirve para reconocer a quien viene seguido y acordarse de lo
          que pide.
        </EmptyState>
      ) : (
        <ul className="card max-w-3xl divide-y divide-line overflow-hidden">
          {customers.items.map((c) => (
            <li key={c.id}>
              <Link href={`/clientes/${c.id}`} className="tap flex min-h-18 items-center gap-3 px-4 py-3">
                <Avatar name={c.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{c.name}</p>
                  {c.phone && c.phone !== c.name ? (
                    <p className="truncate text-sm text-cacao-suave tabular-nums">{c.phone}</p>
                  ) : null}
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-lg leading-tight font-semibold tabular-nums">{formatMXN(c.spentCents)}</p>
                  <p className="text-sm text-cacao-suave">
                    {c.orders === 0 ? "Sin pedidos pagados" : c.orders === 1 ? "1 pedido" : `${c.orders} pedidos`}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="max-w-3xl">
        <Pager
          page={customers.page}
          pages={customers.pages}
          href={(page) => (page <= 1 ? "/clientes" : `/clientes?pagina=${page}`)}
        />
      </div>
    </div>
  );
}
