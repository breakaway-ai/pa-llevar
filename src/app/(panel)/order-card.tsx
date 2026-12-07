import { formatMXN } from "@/lib/domain/money";
import { formatTime } from "@/lib/domain/time";
import type { BoardOrder } from "@/lib/panel/queries";

export const STATUS: Record<BoardOrder["status"], { label: string; tone: string }> = {
  awaiting_payment: { label: "Esperando pago", tone: "bg-maiz text-maiz-deep" },
  paid: { label: "Pagado", tone: "bg-cilantro text-papel" },
  delivered: { label: "Entregado", tone: "bg-line text-cacao" },
  expired: { label: "Sin pagar", tone: "bg-chile-soft text-chile" },
  cancelled: { label: "Cancelado", tone: "bg-chile-soft text-chile" },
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
      className={`card flex motion-safe:animate-rise flex-col gap-3 p-4 ${
        order.status === "paid" ? "border-cilantro bg-cilantro-soft/50" : ""
      } ${settled ? "bg-crema shadow-none" : ""}`}
    >
      <header className="flex flex-col gap-1.5">
        <div className="flex items-start justify-between gap-3">
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-2 font-display text-2xl leading-none font-semibold tabular-nums">
            #{order.number}
            {service ? <span className="font-sans text-sm font-bold text-barro-deep">{service}</span> : null}
          </p>
          <span className={`badge ${status.tone}`}>{status.label}</span>
        </div>
        <p className="flex min-w-0 gap-3 text-sm text-cacao-suave">
          {showCustomer ? <span className="truncate font-semibold">{order.customer.name}</span> : null}
          <time dateTime={order.createdAt} className="shrink-0 tabular-nums">
            {formatTime(order.createdAt)}
          </time>
        </p>
      </header>
      <ul className="flex flex-col gap-1.5">
        {order.items.map((item, i) => (
          <li key={i} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-1">
            <span className="font-bold tabular-nums">{item.qty} ×</span>
            <span>
              {item.name}
              {item.notes ? <span className="mt-0.5 block text-sm text-cacao-suave">{item.notes}</span> : null}
            </span>
          </li>
        ))}
      </ul>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <p className="font-display text-2xl font-semibold tabular-nums">{formatMXN(order.totalCents)}</p>
        {props.children}
      </footer>
    </article>
  );
}
