import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRestaurant } from "@/lib/auth";
import { BackLink, PhoneLink, Stat } from "@/components/ui";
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
  const showPhone = Boolean(customer.phone && customer.phone !== customer.name);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center gap-3">
        <BackLink href="/clientes" label="Volver a clientes" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-title font-semibold text-barro-deep">{customer.name}</h1>
          {showPhone && customer.phone ? <PhoneLink phone={customer.phone} /> : null}
        </div>
        <Link href={`/conversaciones/${customer.id}`} className="btn btn-secondary btn-sm shrink-0">
          Ver chat
        </Link>
      </header>

      <dl className="grid max-w-xl grid-cols-2 gap-3">
        <Stat label="Pedidos pagados" value={String(paid.length)} />
        <Stat label="Total gastado" value={formatMXN(spent)} />
      </dl>

      <h2 className="font-display text-section font-semibold text-barro-deep">Historial</h2>
      {orders.length === 0 ? (
        <p className="card max-w-xl p-4 leading-relaxed text-cacao-suave">
          Todavía no ha pagado un pedido. Cuando lo haga, queda en este historial.
        </p>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {orders.map((order) => (
            <li key={order.id}>
              <OrderCard order={order} showCustomer={false}>
                <time dateTime={order.createdAt} className="text-sm font-semibold text-cacao-suave capitalize">
                  {formatDayLabel(businessDay(new Date(order.createdAt)))}
                </time>
              </OrderCard>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
