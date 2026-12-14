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
const QR_ASK = /\bqr\b|c[oó]digo\s+qr/i;
/** The customer already got a "sent" and is saying the picture is not in the chat. */
const QR_MISSING = /no\s+(me\s+|te\s+)?(lleg|aparece|veo|hay|sali[oó]|est[aá])|sigue\s+sin|d[oó]nde\s+est[aá]/i;
/** The model telling the customer the QR is already in the chat. A question is it asking to confirm. */
const claimsQr = (reply: string) => !reply.includes("?") && /mandé|envié|ah[ií] (te )?va|acabo de (mandar|enviar)/i.test(reply);
const QR_IMAGE_REPLY = "Ahí va la imagen del código QR. Ábrela y escanéala con la app de tu banco, opción CoDi.";
const QR_FAILED_REPLY = "No pude mandar la imagen del código QR. Escríbeme QR y lo intento otra vez.";
const COUNTER_REPLY = "Por ahora este pedido se paga en la caja, cuando pases por él.";

/** send_qr had nothing to charge, so the model's own answer explains it better than a failure notice. */
const NOTHING_TO_CHARGE = ["no_order", "stale", "superseded"];

/** Whether this turn already got an image out. The model often says it sent the QR without calling the tool. */
function sendQrStatus(messages: ModelMessage[] | undefined): "sent" | "failed" | "absent" | "codi_unavailable" {
  if (!messages) return "absent";
  let failed = false;
  let unavailable = false;
  for (const message of messages) {
    if (message.role !== "tool" || !Array.isArray(message.content)) continue;
    for (const part of message.content) {
      if (part.type !== "tool-result" || part.toolName !== "send_qr") continue;
      const output = part.output as { status?: string; value?: { status?: string } };
      const status = output?.value?.status ?? output?.status;
      if (status === "sent") return "sent";
      if (status === "codi_unavailable") unavailable = true;
      else if (!status || !NOTHING_TO_CHARGE.includes(status)) failed = true;
    }
  }
  if (unavailable) return "codi_unavailable";
  return failed ? "failed" : "absent";
}

export type BotRepo = {
  /** Restaurant and customer of a stored inbound message. Null when the number is not a restaurant. */
  resolve(
    msg: InboundMessage,
  ): Promise<{
    restaurant: { id: string; name: string; waPhoneNumberId: string; tone?: string | null; collector?: { holderName: string; clabeLast4: string } | null };
    customerId: string;
  } | null>;
  /** Inbound messages of the customer since `since`, not counting `exceptWaMessageId`. */
  countRecentInbound(customerId: string, since: Date, exceptWaMessageId: string): Promise<number>;
  /**
   * Whether no newer message from the customer has been stored after this one. With `onlyText`
   * an audio or a sticker does not count: it gets its own canned answer.
   */
  isLatestInbound(customerId: string, waMessageId: string, onlyText: boolean): Promise<boolean>;
  /** The last `limit` messages of the conversation, oldest first. */
  history(customerId: string, limit: number): Promise<AgentContext["history"]>;
  /** The customer's latest non-draft orders, newest first. */
  recentOrders(customerId: string, limit: number): Promise<CustomerOrder[]>;
  /** True when the owner took over this chat, from the panel or from WhatsApp. */
  isPaused(customerId: string, now: Date): Promise<boolean>;
  /** True when the menu image was already sent in this window, so a burst cannot send it again. */
  menuSentSince(customerId: string, since: Date): Promise<boolean>;
  /** Holds the customer's turn. False when another run already holds it. */
  claimTurn(customerId: string, owner: string): Promise<boolean>;
  releaseTurn(customerId: string, owner: string): Promise<void>;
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
  /**
   * Used when the customer asks for a QR and the model answers without calling send_qr. Only for an
   * order already waiting for payment: starting a charge takes the model and a clear yes.
   */
  resendQr?: (p: { restaurantId: string; customerId: string }) => Promise<{ status: string }>;
  demo: boolean;
  demoChargeCents?: number;
  now?: () => Date;
  /** How long to wait so a burst of messages collapses into one reply. Tests use 0. */
  debounceMs?: number;
  /** Pause between lock attempts while another run holds the customer. */
  retryMs?: number;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** How long a second message can arrive and still share the first one's reply. */
const BURST_MS = 1200;

/**
 * Builds the bot's entry point: one stored customer message in, the answers out.
 *
 * Two quick messages used to start two runs. Each one could pass the "I am the
 * latest" check before the other was saved, send the menu, and then send its
 * own reply after the model returned. A short wait collapses the burst, a
 * per-customer lock keeps the sends in one run, and the menu is skipped when
 * this chat already got the image. A run whose message is no longer the latest
 * stops without answering, unless it already sent the customer a charge.
 */
export function createInboundHandler(deps: BotDeps) {
  const { repo, wa } = deps;
  const now = deps.now ?? (() => new Date());
  const debounceMs = deps.debounceMs ?? BURST_MS;
  const retryMs = deps.retryMs ?? 250;

  return async function handleInbound(msg: InboundMessage): Promise<void> {
    const who = await repo.resolve(msg);
    if (!who) return;
    const { restaurant, customerId } = who;
    if (await repo.isPaused(customerId, now())) return;

    if (debounceMs > 0) await sleep(debounceMs);

    /** The customer wrote again or the owner stepped in, so this run should stay quiet. */
    const superseded = async () => {
      try {
        if (await repo.isPaused(customerId, now())) return true;
        return !(await repo.isLatestInbound(customerId, msg.waMessageId, msg.kind === "text"));
      } catch (err) {
        console.error("[bot] no se pudo revisar si la respuesta sigue vigente", err);
        return false; // Better to answer twice than not at all.
      }
    };
    if (await superseded()) return;

    let held = false;
    for (let attempt = 0; attempt < 40 && !held; attempt++) {
      if (attempt > 0) {
        await sleep(retryMs);
        if (await superseded()) return;
      }
      held = await repo.claimTurn(customerId, msg.waMessageId);
    }
    // Still not ours after ten seconds: the other run is stuck, or it was dropped because of this
    // message and is slow to notice. Going on without the lock beats leaving the customer unanswered.

    const say = async (body: string, modelMessages?: ModelMessage[]) => {
      const { waMessageId } = await wa.sendText(restaurant.waPhoneNumberId, msg.waId, body);
      await repo.saveOutbound({ restaurantId: restaurant.id, customerId, kind: "text", body, waMessageId, modelMessages });
    };

    try {
      if (await superseded()) return;

      try {
        await deps.reconcileExpired(restaurant.id);
      } catch (err) {
        console.error("[bot] no se pudieron conciliar los cobros vencidos", err);
      }

      if (msg.kind !== "text") return say(ONLY_TEXT_REPLY);

      const menu = await deps.currentMenu(restaurant.id);
      if (!menu) return say(NO_MENU_REPLY);

      if (menu.imageUrl && !(await superseded())) {
        const since = new Date(now().getTime() - NEW_CONVERSATION_MS);
        const fresh = (await repo.countRecentInbound(customerId, since, msg.waMessageId)) === 0;
        const already = await repo.menuSentSince(customerId, since);
        if (fresh && !already) {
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

      if (await superseded()) return;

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
          restaurant: {
            id: restaurant.id,
            name: restaurant.name,
            tone: restaurant.tone ?? null,
            collector: restaurant.collector ?? null,
          },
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

      // The model often says the QR is in the chat and never calls send_qr, so no image goes out.
      const asked = msg.text ?? "";
      if (QR_ASK.test(asked) && deps.resendQr) {
        let status = sendQrStatus(turn);
        // A previous "sent" can mean Meta accepted an image the phone never showed.
        if (status === "sent" && QR_MISSING.test(asked)) status = "absent";
        if (status === "codi_unavailable") {
          reply = COUNTER_REPLY;
        } else if (status === "absent" && !(await superseded())) {
          try {
            const result = await deps.resendQr({ restaurantId: restaurant.id, customerId });
            if (result.status === "sent") reply = QR_IMAGE_REPLY;
            else if (result.status === "codi_unavailable") reply = COUNTER_REPLY;
            else if (result.status === "no_order") {
              // Nothing is waiting for payment, so the model's answer stands, unless it says the
              // image is in the chat. That turn is not stored: the next one would believe it.
              if (claimsQr(reply)) {
                reply = QR_FAILED_REPLY;
                turn = undefined;
              }
            } else {
              console.error(`[bot] el QR del cliente ${customerId} no salió: ${result.status}`);
              reply = QR_FAILED_REPLY;
            }
          } catch (err) {
            console.error(`[bot] no se pudo mandar el QR al cliente ${customerId}`, err);
            reply = QR_FAILED_REPLY;
          }
        } else if (status === "failed") {
          reply = QR_FAILED_REPLY;
        } else if (status === "sent") {
          reply = QR_IMAGE_REPLY;
        }
      }

      await say(reply, turn);
    } finally {
      await repo.releaseTurn(customerId, msg.waMessageId);
    }
  };
}
