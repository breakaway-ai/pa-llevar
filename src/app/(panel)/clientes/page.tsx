import Link from "next/link";
import { requireRestaurant } from "@/lib/auth";
import { IconPeople } from "@/components/icons";
import { Avatar, EmptyState, PageHeader } from "@/components/ui";
import { formatMXN } from "@/lib/domain/money";
import { customerStats } from "@/lib/sales/queries";

export const metadata = { title: "Clientes · Pa' llevar" };

export default async function CustomersPage() {
  const { restaurant } = await requireRestaurant();
  const customers = await customerStats(restaurant.id);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Clientes"
        lede="Quien te escribe queda guardado, con lo que ha pedido y cuánto ha gastado."
      />
      {customers.length === 0 ? (
        <EmptyState
          title="Todavía no hay clientes"
          icon={<IconPeople className="size-7" />}
          action={{ href: "/menu", label: "Publicar el menú de hoy" }}
        >
          Cada persona que le escriba al bot se guarda aquí. Sirve para reconocer a quien viene seguido y acordarse de lo
          que pide.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {customers.map((c) => (
            <li key={c.id}>
              <Link href={`/clientes/${c.id}`} className="card flex items-center gap-3 p-3">
                <Avatar name={c.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{c.name}</p>
                  <p className="truncate text-sm text-cacao-suave">
                    {c.phone && c.phone !== c.name ? `${c.phone} · ` : ""}
                    {c.orders === 0 ? "Sin pedidos pagados" : c.orders === 1 ? "1 pedido" : `${c.orders} pedidos`}
                  </p>
                </div>
                <p className="shrink-0 font-display text-lg font-semibold tabular-nums">{formatMXN(c.spentCents)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
