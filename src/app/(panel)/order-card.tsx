import { formatMXN } from "@/lib/domain/money";
import { formatTime } from "@/lib/domain/time";
import type { BoardOrder } from "@/lib/panel/queries";

export const STATUS: Record<BoardOrder["status"], { label: string; tone: string }> = {
  on_account: { label: "En cuenta", tone: "bg-adobe text-papel" },
  awaiting_payment: { label: "Esperando pago", tone: "bg-maiz text-maiz-deep" },
  pay_at_counter: { label: "En caja", tone: "bg-maiz text-maiz-deep" },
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

/** Rubber-stamp colors: ink and border share the status color, the paper stays white. */
const STAMP: Record<BoardOrder["status"], string> = {
  on_account: "border-adobe text-adobe",
  awaiting_payment: "border-maiz-deep text-maiz-deep",
  pay_at_counter: "border-maiz-deep text-maiz-deep",
  paid: "border-cilantro text-cilantro",
  delivered: "border-cacao-tenue text-cacao-suave",
  expired: "border-chile text-chile",
  cancelled: "border-chile text-chile",
};

/** One order as a kitchen ticket (comanda). `children` is the action area. */
export function OrderCard(props: { order: BoardOrder; showCustomer?: boolean; children?: React.ReactNode }) {
  const { order, showCustomer = true } = props;
  const status = STATUS[order.status];
  const service = serviceLabel(order);
  const settled = order.status === "delivered" || order.status === "expired" || order.status === "cancelled";
  return (
    <div className={`motion-safe:animate-rise ${settled ? "" : "drop-shadow-ticket"}`}>
      <article className={`ticket flex flex-col gap-3 px-5 pt-6 pb-7 ${settled ? "ticket-settled" : ""}`}>
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-cacao-suave">Comanda</p>
            <p className="font-display text-[2.5rem] leading-none font-semibold tracking-tight tabular-nums">
              #{order.number}
            </p>
          </div>
          <span
            className={`mt-1 shrink-0 -rotate-6 rounded-lg border-2 px-2.5 py-1 text-sm leading-none font-extrabold ${STAMP[order.status]}`}
          >
            {status.label}
          </span>
        </header>

        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          {order.service === "mesa" && service ? (
            <span className="badge bg-maiz text-maiz-deep">{service}</span>
          ) : service ? (
            <span className="font-extrabold text-barro-deep">{service}</span>
          ) : null}
          {showCustomer ? <span className="min-w-0 truncate font-semibold text-cacao-suave">{order.customer.name}</span> : null}
          <time dateTime={order.createdAt} className="ml-auto shrink-0 text-cacao-suave tabular-nums">
            {formatTime(order.createdAt)}
          </time>
        </p>

        <hr className="ticket-rule" />

        <ul className="flex flex-col gap-2">
          {order.items.map((item, i) => (
            <li key={i} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-baseline gap-x-1">
              <span className="font-display text-xl leading-none font-semibold text-barro tabular-nums">{item.qty}×</span>
              <span className="text-lg leading-snug font-semibold">
                {item.name}
                {item.notes ? (
                  <span className="mt-1 block rounded-lg bg-maiz px-2 py-1 text-sm font-bold text-maiz-deep">
                    Nota: {item.notes}
                  </span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>

        <hr className="ticket-rule" />

        <p className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-bold text-cacao-suave">Total</span>
          <span className="font-display text-2xl font-semibold tabular-nums">{formatMXN(order.totalCents)}</span>
        </p>

        <div className="flex flex-col gap-2 empty:hidden [&>.btn]:w-full">{props.children}</div>
      </article>
    </div>
  );
}
