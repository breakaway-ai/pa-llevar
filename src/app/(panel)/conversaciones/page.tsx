import Link from "next/link";
import { requireRestaurant } from "@/lib/auth";
import { IconChat } from "@/components/icons";
import { Avatar, EmptyState, PageHeader, Pager } from "@/components/ui";
import { formatChatStamp } from "@/lib/domain/time";
import { parsePage } from "@/lib/panel/page";
import { conversationPage } from "@/lib/panel/queries";
import { LiveRefresh } from "../live-refresh";

export const metadata = { title: "Chats · Pa' llevar" };

function preview(c: {
  lastKind: string;
  lastBody: string;
  lastDirection: "in" | "out";
  lastActor: "customer" | "bot" | "owner" | null;
}): string {
  const text = c.lastKind === "text" ? c.lastBody : c.lastKind === "image" ? "Imagen" : "Mensaje sin texto";
  if (c.lastActor === "owner") return `Tú: ${text}`;
  return c.lastDirection === "out" ? `Bot: ${text}` : text;
}

export default async function ConversationsPage({ searchParams }: PageProps<"/conversaciones">) {
  const { restaurant } = await requireRestaurant();
  const { pagina } = await searchParams;
  const list = await conversationPage(restaurant.id, parsePage(pagina));
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Conversaciones" lede="Lo que el bot contesta por ti. Si respondes desde la app, ese chat se pausa." />
      <LiveRefresh table="messages" filter={`restaurant_id=eq.${restaurant.id}`} />
      {list.total === 0 ? (
        <EmptyState
          title="Nadie ha escrito todavía"
          icon={<IconChat className="size-7" />}
          action={{ href: "/menu", label: "Revisar el menú del día" }}
        >
          En cuanto alguien escriba al WhatsApp de la fonda, la conversación aparece aquí sola.
        </EmptyState>
      ) : (
        <ul className="card max-w-3xl divide-y divide-line overflow-hidden">
          {list.items.map((c) => (
            <li key={c.customer.id}>
              <Link href={`/conversaciones/${c.customer.id}`} className="tap flex min-h-18 items-center gap-3 px-4 py-3">
                <Avatar name={c.customer.name} />
                <div className="min-w-0 flex-1">
                  <p className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-bold">{c.customer.name}</span>
                    {c.paused ? <span className="badge shrink-0 bg-maiz px-2 text-xs text-maiz-deep">En pausa</span> : null}
                  </p>
                  <p className="truncate text-sm text-cacao-suave">{preview(c)}</p>
                </div>
                <time dateTime={c.lastAt} className="shrink-0 self-start pt-0.5 text-xs font-bold text-cacao-suave tabular-nums">
                  {formatChatStamp(c.lastAt)}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="max-w-3xl">
        <Pager
          page={list.page}
          pages={list.pages}
          href={(page) => (page <= 1 ? "/conversaciones" : `/conversaciones?pagina=${page}`)}
        />
      </div>
    </div>
  );
}
