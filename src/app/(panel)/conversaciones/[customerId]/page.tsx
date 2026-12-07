import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRestaurant } from "@/lib/auth";
import { IconChat } from "@/components/icons";
import { BackLink, EmptyState, PhoneLink } from "@/components/ui";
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
  const showPhone = Boolean(customer.phone && customer.phone !== customer.name);
  const pauseNote = !paused
    ? "El bot contesta solo."
    : pause?.manual
      ? "Pausado por ti. El bot no contesta hasta que lo reanudes."
      : pause?.until
        ? `Pausado porque contestaste desde WhatsApp. Se reanuda a las ${formatTime(pause.until)}.`
        : "El bot está en pausa.";

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <header className="flex items-center gap-3">
        <BackLink href="/conversaciones" label="Volver a conversaciones" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-title font-semibold text-barro-deep">{customer.name}</h1>
          {showPhone && customer.phone ? <PhoneLink phone={customer.phone} /> : null}
        </div>
        <Link href={`/clientes/${customer.id}`} className="btn btn-secondary btn-sm shrink-0">
          Ver pedidos
        </Link>
      </header>
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl py-2 pr-2 pl-4 ${
          paused ? "bg-maiz text-maiz-deep" : "border border-line bg-papel text-cacao-suave"
        }`}
      >
        <p className="min-w-0 flex-1 text-sm font-semibold">{pauseNote}</p>
        <PauseButton customerId={customer.id} paused={paused} />
      </div>
      <LiveRefresh table="messages" filter={`customer_id=eq.${customer.id}`} />
      {messages.length === 0 ? (
        <EmptyState title="Este chat está vacío" icon={<IconChat className="size-7" />}>
          Todavía no hay mensajes con esta persona.
        </EmptyState>
      ) : (
        <ol className="flex flex-col gap-2.5">
          {messages.map((m) => {
            const mine = m.actor === "owner";
            const fromBot = !mine && m.direction === "out";
            return (
              <li
                key={m.id}
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-card motion-safe:animate-rise sm:max-w-[75%] ${
                  mine
                    ? "self-end rounded-br-md bg-cilantro-soft text-cacao"
                    : fromBot
                      ? "self-end rounded-br-md bg-maiz text-cacao"
                      : "self-start rounded-bl-md border border-line bg-papel"
                }`}
              >
                <span className="sr-only">{mine ? "Tú: " : fromBot ? "Bot: " : "Cliente: "}</span>
                {mine ? <p className="text-xs font-extrabold text-cilantro">Tú</p> : null}
                <p className="whitespace-pre-wrap break-words">
                  {m.body || (m.kind === "image" ? "Imagen" : m.kind === "text" ? "" : "Mensaje sin texto")}
                </p>
                <p className="mt-1 text-right text-xs font-semibold text-cacao-suave">
                  <time dateTime={m.createdAt}>{formatTime(m.createdAt)}</time>
                </p>
              </li>
            );
          })}
        </ol>
      )}
      <p className="text-center text-xs font-semibold text-cacao-suave">
        Si contestas desde la app de WhatsApp Business, el bot se pausa en este chat.
      </p>
      <ScrollToEnd count={messages.length} />
    </div>
  );
}
