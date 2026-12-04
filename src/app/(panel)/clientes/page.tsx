import Link from "next/link";
import { requireRestaurant } from "@/lib/auth";
import { formatMXN } from "@/lib/domain/money";
import { customerStats } from "@/lib/sales/queries";

export const metadata = { title: "Clientes · Pa' llevar" };

export default async function CustomersPage() {
  const { restaurant } = await requireRestaurant();
  const customers = await customerStats(restaurant.id);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-orange-950">Clientes</h1>
      {customers.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-stone-600">
          Cada persona que le escriba al bot queda guardada aquí, con lo que ha pedido y gastado.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {customers.map((c) => (
            <li key={c.id}>
              <Link href={`/clientes/${c.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{c.name}</p>
                  <p className="truncate text-sm text-stone-500">
                    {c.phone && c.phone !== c.name ? `${c.phone} · ` : ""}
                    {c.orders === 0 ? "Sin pedidos pagados" : c.orders === 1 ? "1 pedido" : `${c.orders} pedidos`}
                  </p>
                </div>
                <p className="shrink-0 font-semibold tabular-nums">{formatMXN(c.spentCents)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
