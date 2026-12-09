import type { sendImage, sendText } from "@/lib/whatsapp/client";
import type { InboundMessage } from "@/lib/whatsapp/inbound";
import type { ModelMessage } from "ai";
import { SupersededError, type AgentContext, type AgentReply, type CustomerOrder, type MenuForBot } from "./agent";

export const ONLY_TEXT_REPLY = "Por ahora solo puedo leer mensajes de texto. Escríbeme tu pedido y con gusto lo tomo.";
export const NO_MENU_REPLY = "Hola, el menú de hoy todavía no está listo. Escríbenos en un ratito.";
export const ERROR_REPLY = "Tuve un problema para tomar tu pedido. ¿Me lo repites, por favor?";

const HISTORY_LIMIT = 20;
const ORDERS_LIMIT = 5;
/** A customer silent for this long is starting a new conversation and gets the menu image. */
const NEW_CONVERSATION_MS = 6 * 60 * 60 * 1000;

export type BotRepo = {
  /** Restaurant and customer of a stored inbound message. Null when the number is not a restaurant. */
  resolve(
    msg: InboundMessage,
  ): Promise<{
    restaurant: { id: string; name: string; waPhoneNumberId: string; tableCount?: number | null };
    customerId: string;
  } | null>;
  /** Inbound messages of the customer since `since`, not counting `exceptWaMessageId`. */
  countRecentInbound(customerId: string, since: Date, exceptWaMessageId: string): Promise<number>;
  /** Whether no newer text from the customer has been stored after this one. */
  isLatestInbound(customerId: string, waMessageId: string): Promise<boolean>;
  /** The last `limit` messages of the conversation, oldest first. */
  history(customerId: string, limit: number): Promise<AgentContext["history"]>;
  /** The customer's latest non-draft orders, newest first. */
  recentOrders(customerId: string, limit: number): Promise<CustomerOrder[]>;
  /** True when the owner took over this chat, from the panel or from WhatsApp. */
  isPaused(customerId: string, now: Date): Promise<boolean>;
  saveOutbound(p: {
    restaurantId: string;
    customerId: string;
    kind: "text" | "image";
    body: string;
    waMessageId: string;
    /** The bot's turn that produced this reply, kept for the next one. */
    modelMessages?: ModelMessage[];
  }): Promise<void>;
};

export type BotDeps = {
  repo: BotRepo;
  /** Today's published menu of the restaurant, if any. */
  currentMenu: (restaurantId: string) => Promise<MenuForBot | null>;
  reconcileExpired: (restaurantId: string) => Promise<number>;
  runAgent: (ctx: AgentContext) => Promise<AgentReply>;
  wa: { sendText: typeof sendText; sendImage: typeof sendImage };
  demo: boolean;
  demoChargeCents?: number;
  now?: () => Date;
};

/** Builds the bot's entry point: one stored customer message in, the answers out. */
export function createInboundHandler(deps: BotDeps) {
  const { repo, wa } = deps;
  const now = deps.now ?? (() => new Date());

  return async function handleInbound(msg: InboundMessage): Promise<void> {
    const who = await repo.resolve(msg);
    if (!who) return;
    const { restaurant, customerId } = who;
    if (await repo.isPaused(customerId, now())) return;

    const say = async (body: string, modelMessages?: ModelMessage[]) => {
      const { waMessageId } = await wa.sendText(restaurant.waPhoneNumberId, msg.waId, body);
      await repo.saveOutbound({ restaurantId: restaurant.id, customerId, kind: "text", body, waMessageId, modelMessages });
    };

    try {
      await deps.reconcileExpired(restaurant.id);
    } catch (err) {
      console.error("[bot] no se pudieron conciliar los cobros vencidos", err);
    }

    if (msg.kind !== "text") return say(ONLY_TEXT_REPLY);

    // People send several short messages in a row. Each one starts its own run, so only
    // the run of the newest message answers, and it reads the whole conversation.
    if (!(await repo.isLatestInbound(customerId, msg.waMessageId))) return;

    const menu = await deps.currentMenu(restaurant.id);
    if (!menu) return say(NO_MENU_REPLY);

    if (menu.imageUrl) {
      const since = new Date(now().getTime() - NEW_CONVERSATION_MS);
      if ((await repo.countRecentInbound(customerId, since, msg.waMessageId)) === 0) {
        const caption = `Este es el menú de hoy en ${restaurant.name}`;
        try {
          const { waMessageId } = await wa.sendImage(restaurant.waPhoneNumberId, msg.waId, menu.imageUrl, caption);
          await repo.saveOutbound({
            restaurantId: restaurant.id,
            customerId,
            kind: "image",
            body: caption,
            waMessageId,
          });
        } catch (err) {
          console.error("[bot] no se pudo mandar la imagen del menú", err);
        }
      }
    }

    // The customer may write again, or the owner step in, while the model is thinking.
    // ponytail: checked, not locked. A message landing in the instant between the last check and
    // the send still gets two answers; a lock per customer in the database would close that.
    const superseded = async () => {
      try {
        if (await repo.isPaused(customerId, now())) return true;
        return !(await repo.isLatestInbound(customerId, msg.waMessageId));
      } catch (err) {
        console.error("[bot] no se pudo revisar si la respuesta sigue vigente", err);
        return false; // Better to answer twice than not at all.
      }
    };

    let reply: string;
    let turn: ModelMessage[] | undefined;
    try {
      const [history, orders] = await Promise.all([
        repo.history(customerId, HISTORY_LIMIT),
        repo.recentOrders(customerId, ORDERS_LIMIT),
      ]);
      // An earlier run may have answered in the meantime, and the menu image is stored as ours
      // too. The model must be handed a conversation that ends with the customer.
      while (history.at(-1)?.role === "assistant") history.pop();
      ({ reply, messages: turn } = await deps.runAgent({
        restaurant: { id: restaurant.id, name: restaurant.name, tableCount: restaurant.tableCount ?? null },
        customerId,
        menu,
        history,
        orders,
        now: now(),
        demo: deps.demo,
        demoChargeCents: deps.demoChargeCents,
        superseded,
      }));
    } catch (err) {
      if (err instanceof SupersededError) return;
      console.error(`[bot] el agente falló con el mensaje ${msg.waMessageId}`, err);
      if (await superseded()) return;
      reply = ERROR_REPLY;
    }
    await say(reply, turn);
  };
}
