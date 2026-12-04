import type { InboundMessage } from "@/lib/whatsapp/inbound";

/**
 * Entry point of the bot for one customer message. The webhook has already
 * stored the message; the agent that answers it arrives with the bot task.
 */
export async function handleInbound(msg: InboundMessage): Promise<void> {
  console.info(`[bot] mensaje ${msg.waMessageId} (${msg.kind}) recibido, sin respuesta automática todavía`);
}
