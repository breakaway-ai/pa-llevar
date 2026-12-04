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
      className={`card flex flex-col gap-3 p-4 ${
        order.status === "paid" ? "border-cilantro bg-cilantro-soft/50" : ""
      } ${settled ? "bg-crema shadow-none" : ""}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-2xl leading-none font-semibold tabular-nums">
            #{order.number}
            {service ? (
              <span className="ml-2 align-middle text-sm font-bold tracking-normal text-barro-deep">{service}</span>
            ) : null}
          </p>
          <p className="mt-1 truncate text-sm text-cacao-suave">
            {showCustomer ? `${order.customer.name} · ` : ""}
            <time dateTime={order.createdAt}>{formatTime(order.createdAt)}</time>
          </p>
        </div>
        <span className={`badge ${status.tone}`}>{status.label}</span>
      </header>
      <ul className="flex flex-col gap-1.5">
        {order.items.map((item, i) => (
          <li key={i}>
            <span className="font-bold tabular-nums">{item.qty} ×</span> {item.name}
            {item.notes ? <span className="mt-0.5 block pl-7 text-sm text-cacao-suave">{item.notes}</span> : null}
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
