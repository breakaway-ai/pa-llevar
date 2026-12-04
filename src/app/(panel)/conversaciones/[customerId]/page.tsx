import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRestaurant } from "@/lib/auth";
import { formatTime } from "@/lib/domain/time";
import { conversationPause, getCustomer, isUuid, thread } from "@/lib/panel/queries";
import { LiveRefresh } from "../../live-refresh";
import { PauseButton } from "./pause-button";
import { ScrollToEnd } from "./scroll-to-end";

export const metadata = { title: "Chat · Pa' llevar" };

export default async function ThreadPage({ params }: PageProps<"/conversaciones/[customerId]">) {
  const { customerId } = await params;
  const { restaurant } = await requireRestaurant();
  if (!isUuid(customerId)) notFound();
  const customer = await getCustomer(restaurant.id, customerId);
  if (!customer) notFound();
  const [messages, pause] = await Promise.all([
    thread(restaurant.id, customerId),
    conversationPause(restaurant.id, customerId),
  ]);
  const paused = pause?.paused ?? false;
  const pauseNote = !paused
    ? "El bot contesta solo."
    : pause?.manual
      ? "Pausado por ti. El bot no contesta hasta que lo reanudes."
      : pause?.until
        ? `Pausado porque contestaste desde WhatsApp. Se reanuda a las ${formatTime(pause.until)}.`
        : "El bot está en pausa.";

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-center gap-3">
        <Link href="/conversaciones" aria-label="Volver a conversaciones" className="rounded-full bg-white px-3 py-2">
          ←
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold text-orange-950">{customer.name}</h1>
          {customer.phone && customer.phone !== customer.name ? (
            <p className="text-sm text-stone-500">{customer.phone}</p>
          ) : null}
        </div>
        <Link href={`/clientes/${customer.id}`} className="shrink-0 text-sm font-semibold text-orange-800">
          Ver pedidos
        </Link>
      </header>
      <div
        className={`flex items-center justify-between gap-3 rounded-2xl px-3 py-2 ${
          paused ? "bg-amber-100 text-amber-950" : "bg-white text-stone-600"
        }`}
      >
        <p className="text-sm">{pauseNote}</p>
        <PauseButton customerId={customer.id} paused={paused} />
      </div>
      <LiveRefresh table="messages" filter={`customer_id=eq.${customer.id}`} />
      <ol className="flex flex-col gap-2">
        {messages.map((m) => (
          <li
            key={m.id}
            className={`max-w-[85%] rounded-2xl px-3 py-2 shadow-sm ${
              m.direction === "out" ? "self-end bg-green-100" : "self-start bg-white"
            }`}
          >
            <span className="sr-only">{m.actor === "owner" ? "Tú: " : m.direction === "out" ? "Bot: " : "Cliente: "}</span>
            {m.actor === "owner" ? <p className="text-xs font-semibold text-green-800">Tú</p> : null}
            <p className="whitespace-pre-wrap break-words">
              {m.kind === "image" ? "📷 " : ""}
              {m.body || (m.kind === "text" ? "" : "Mensaje sin texto")}
            </p>
            <p className="mt-1 text-right text-xs text-stone-500">{formatTime(m.createdAt)}</p>
          </li>
        ))}
      </ol>
      <p className="text-center text-xs text-stone-500">
        Si contestas desde la app de WhatsApp Business, el bot se pausa en este chat.
      </p>
      <ScrollToEnd count={messages.length} />
    </div>
  );
}
