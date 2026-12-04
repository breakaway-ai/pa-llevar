import { formatMXN } from "@/lib/domain/money";
import { formatTime } from "@/lib/domain/time";
import type { BoardOrder } from "@/lib/panel/queries";

export const STATUS: Record<BoardOrder["status"], { label: string; tone: string }> = {
  awaiting_payment: { label: "Esperando pago", tone: "bg-amber-100 text-amber-900" },
  paid: { label: "Pagado", tone: "bg-green-600 text-white" },
  delivered: { label: "Entregado", tone: "bg-stone-200 text-stone-700" },
  expired: { label: "Sin pagar", tone: "bg-red-100 text-red-800" },
  cancelled: { label: "Cancelado", tone: "bg-red-100 text-red-800" },
};

export function serviceLabel(order: Pick<BoardOrder, "service" | "tableLabel">): string {
  if (order.service === "mesa") return order.tableLabel ? `Mesa ${order.tableLabel}` : "En mesa";
  if (order.service === "llevar") return "Para llevar";
  return "";
}

/** One order as the kitchen needs to read it. `children` is the action area. */
export function OrderCard(props: { order: BoardOrder; showCustomer?: boolean; children?: React.ReactNode }) {
  const { order, showCustomer = true } = props;
  const status = STATUS[order.status];
  const service = serviceLabel(order);
  const settled = order.status === "delivered" || order.status === "expired" || order.status === "cancelled";
  return (
    <article
      className={`flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm ${
        order.status === "paid" ? "ring-2 ring-green-600" : ""
      } ${settled ? "opacity-70" : ""}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xl font-bold tabular-nums">
            #{order.number}
            {service ? <span className="ml-2 text-base font-semibold text-orange-800">{service}</span> : null}
          </p>
          <p className="truncate text-sm text-stone-500">
            {showCustomer ? `${order.customer.name} · ` : ""}
            {formatTime(order.createdAt)}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${status.tone}`}>{status.label}</span>
      </header>
      <ul className="flex flex-col gap-1">
        {order.items.map((item, i) => (
          <li key={i}>
            <span className="font-semibold tabular-nums">{item.qty} ×</span> {item.name}
            {item.notes ? <span className="block pl-7 text-sm text-stone-600">{item.notes}</span> : null}
          </li>
        ))}
      </ul>
      <footer className="flex items-center justify-between gap-3 border-t border-stone-100 pt-2">
        <p className="text-lg font-bold tabular-nums">{formatMXN(order.totalCents)}</p>
        {props.children}
      </footer>
    </article>
  );
}
