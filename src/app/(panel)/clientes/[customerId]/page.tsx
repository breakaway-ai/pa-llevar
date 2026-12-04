import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRestaurant } from "@/lib/auth";
import { formatMXN } from "@/lib/domain/money";
import { businessDay, formatDayLabel } from "@/lib/domain/time";
import { customerOrders, getCustomer, isUuid } from "@/lib/panel/queries";
import { OrderCard } from "../../order-card";

export const metadata = { title: "Cliente · Pa' llevar" };

export default async function CustomerPage({ params }: PageProps<"/clientes/[customerId]">) {
  const { customerId } = await params;
  const { restaurant } = await requireRestaurant();
  if (!isUuid(customerId)) notFound();
  const customer = await getCustomer(restaurant.id, customerId);
  if (!customer) notFound();
  const orders = await customerOrders(restaurant.id, customerId);
  const paid = orders.filter((o) => o.status === "paid" || o.status === "delivered");
  const spent = paid.reduce((sum, o) => sum + o.totalCents, 0);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3">
        <Link href="/clientes" aria-label="Volver a clientes" className="rounded-full bg-white px-3 py-2">
          ←
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold text-orange-950">{customer.name}</h1>
          {customer.phone && customer.phone !== customer.name ? (
            <p className="text-sm text-stone-500">{customer.phone}</p>
          ) : null}
        </div>
        <Link href={`/conversaciones/${customer.id}`} className="shrink-0 text-sm font-semibold text-orange-800">
          Ver chat
        </Link>
      </header>

      <dl className="grid grid-cols-2 gap-2">
        <div className="flex flex-col-reverse rounded-2xl bg-white p-3 shadow-sm">
          <dt className="text-xs text-stone-500">Pedidos pagados</dt>
          <dd className="text-xl font-bold tabular-nums text-orange-950">{paid.length}</dd>
        </div>
        <div className="flex flex-col-reverse rounded-2xl bg-white p-3 shadow-sm">
          <dt className="text-xs text-stone-500">Total gastado</dt>
          <dd className="text-xl font-bold tabular-nums text-orange-950">{formatMXN(spent)}</dd>
        </div>
      </dl>

      <h2 className="font-semibold">Historial</h2>
      {orders.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-stone-600">Todavía no ha hecho pedidos.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {orders.map((order) => (
            <li key={order.id}>
              <OrderCard order={order} showCustomer={false}>
                <span className="text-sm capitalize text-stone-500">
                  {formatDayLabel(businessDay(new Date(order.createdAt)))}
                </span>
              </OrderCard>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
