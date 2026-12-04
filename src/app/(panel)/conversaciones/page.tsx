import Link from "next/link";
import { requireRestaurant } from "@/lib/auth";
import { formatTime } from "@/lib/domain/time";
import { conversations } from "@/lib/panel/queries";
import { LiveRefresh } from "../live-refresh";

export const metadata = { title: "Chats · Pa' llevar" };

function preview(c: {
  lastKind: string;
  lastBody: string;
  lastDirection: "in" | "out";
  lastActor: "customer" | "bot" | "owner" | null;
}): string {
  const text = c.lastKind === "text" ? c.lastBody : c.lastKind === "image" ? "📷 Imagen" : "Mensaje sin texto";
  if (c.lastActor === "owner") return `Tú: ${text}`;
  return c.lastDirection === "out" ? `Bot: ${text}` : text;
}

export default async function ConversationsPage() {
  const { restaurant } = await requireRestaurant();
  const list = await conversations(restaurant.id);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-orange-950">Conversaciones</h1>
      <LiveRefresh table="messages" filter={`restaurant_id=eq.${restaurant.id}`} />
      {list.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-stone-600">
          Aquí vas a ver lo que el bot platica con cada cliente. Todavía no ha escrito nadie.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((c) => (
            <li key={c.customer.id}>
              <Link
                href={`/conversaciones/${c.customer.id}`}
                className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {c.customer.name}
                    {c.paused ? <span className="ml-2 text-xs font-semibold text-amber-700">En pausa</span> : null}
                  </p>
                  <p className="truncate text-sm text-stone-500">{preview(c)}</p>
                </div>
                <p className="shrink-0 text-xs text-stone-500">{formatTime(c.lastAt)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
