import Link from "next/link";
import { Fragment } from "react";
import { notFound } from "next/navigation";
import { requireRestaurant } from "@/lib/auth";
import { IconChat, IconReceipt } from "@/components/icons";
import { BackLink, EmptyState, PhoneLink } from "@/components/ui";
import { formatChatDay, formatTime } from "@/lib/domain/time";
import { parseInstant } from "@/lib/panel/page";
import { conversationPause, getCustomer, isUuid, thread } from "@/lib/panel/queries";
import { LiveRefresh } from "../../live-refresh";
import { Composer } from "./composer";
import { PauseButton } from "./pause-button";
import { ScrollToEnd } from "./scroll-to-end";

export const metadata = { title: "Chat · Pa' llevar" };

export default async function ThreadPage({
  params,
  searchParams,
}: PageProps<"/conversaciones/[customerId]">) {
  const { customerId } = await params;
  const { antes } = await searchParams;
  const before = parseInstant(antes);
  const { restaurant } = await requireRestaurant();
  if (!isUuid(customerId)) notFound();
  const customer = await getCustomer(restaurant.id, customerId);
  if (!customer) notFound();
  const [threadPage, pause] = await Promise.all([
    thread(restaurant.id, customerId, { before }),
    conversationPause(restaurant.id, customerId),
  ]);
  const { messages, hasOlder } = threadPage;
  const paused = pause?.paused ?? false;
  const now = new Date();
  const showPhone = Boolean(customer.phone && customer.phone !== customer.name);
  const pauseNote = !paused
    ? "El bot contesta solo."
    : pause?.manual
      ? "Pausado por ti. El bot no contesta hasta que lo reanudes."
      : pause?.until
        ? `Pausado porque contestaste desde WhatsApp. Se reanuda a las ${formatTime(pause.until)}.`
        : "El bot está en pausa.";

  return (
    // Fills the screen between the panel header and the bottom nav, so only the messages scroll.
    <div className="mx-auto -mt-2 -mb-[5.75rem] flex h-[calc(100dvh-10rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line bg-papel shadow-card lg:-mt-2 lg:-mb-20 lg:h-[calc(100dvh-8rem)]">
      <header className="flex items-center gap-3 border-b border-line px-3 py-2.5">
        <BackLink href="/conversaciones" label="Volver a conversaciones" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-xl leading-tight font-semibold text-barro-deep">{customer.name}</h1>
          {showPhone && customer.phone ? (
            // The link keeps its 44px tap height; the negative margin just keeps it close to the name.
            <div className="-mt-2.5 -mb-3">
              <PhoneLink phone={customer.phone} />
            </div>
          ) : null}
        </div>
        <Link
          href={`/clientes/${customer.id}`}
          aria-label="Ver pedidos"
          title="Ver pedidos"
          className="tap inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-papel text-cacao"
        >
          <IconReceipt className="size-5" />
        </Link>
      </header>
      <div
        className={`flex items-center justify-between gap-3 border-b border-line py-1.5 pr-2 pl-4 ${
          paused ? "bg-maiz text-maiz-deep" : "bg-crema text-cacao-suave"
        }`}
      >
        <p className="min-w-0 flex-1 text-sm font-semibold">{pauseNote}</p>
        <PauseButton customerId={customer.id} paused={paused} />
      </div>
      <LiveRefresh table="messages" filter={`customer_id=eq.${customer.id}`} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-crema px-3 py-4">
        {messages.length === 0 ? (
          <EmptyState title="Este chat está vacío" icon={<IconChat className="size-7" />}>
            Todavía no hay mensajes con esta persona. Escríbele abajo.
          </EmptyState>
        ) : (
          <ol className="flex flex-col gap-2.5">
            {hasOlder && messages[0] ? (
              <li className="mb-1 self-center">
                <Link
                  href={`/conversaciones/${customer.id}?antes=${encodeURIComponent(messages[0].createdAt)}`}
                  className="btn btn-secondary"
                >
                  Mensajes anteriores
                </Link>
              </li>
            ) : null}
            {before ? (
              <li className="mb-1 self-center text-center">
                <p className="text-sm font-semibold text-cacao-suave">Estás viendo mensajes anteriores.</p>
                <Link href={`/conversaciones/${customer.id}`} className="text-link inline-flex min-h-11 items-center text-sm">
                  Ver lo más reciente
                </Link>
              </li>
            ) : null}
            {messages.map((m, i) => {
              const day = formatChatDay(m.createdAt, now);
              const newDay = i === 0 || formatChatDay(messages[i - 1].createdAt, now) !== day;
              const mine = m.actor === "owner";
              const fromBot = !mine && m.direction === "out";
              return (
                <Fragment key={m.id}>
                  {newDay ? (
                    <li className="my-1 self-center rounded-full border border-line bg-papel px-3 py-1 text-xs font-bold text-cacao-suave">
                      {day}
                    </li>
                  ) : null}
                  <li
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
                </Fragment>
              );
            })}
          </ol>
        )}
        <ScrollToEnd count={messages.length} edge={before ? "start" : "end"} />
      </div>
      <Composer customerId={customer.id} />
    </div>
  );
}
