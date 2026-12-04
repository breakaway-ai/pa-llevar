import { env } from "@/lib/env";
import { menus } from "@/lib/menu";
import { orders } from "@/lib/orders";
import { sendImageForRestaurant, sendTextForRestaurant } from "@/lib/whatsapp/send";
import type { InboundMessage } from "@/lib/whatsapp/inbound";
import { runAgent } from "./agent";
import { createInboundHandler } from "./handle";
import { claudeLlm } from "./llm";
import { supabaseBotRepo } from "./repo";

let handler: ((msg: InboundMessage) => Promise<void>) | undefined;

/** The bot wired to Supabase, Claude, pey and WhatsApp. Server only. */
export function handleInbound(msg: InboundMessage): Promise<void> {
  handler ??= createInboundHandler({
    repo: supabaseBotRepo(),
    currentMenu: (restaurantId) => menus().currentMenu(restaurantId),
    reconcileExpired: (restaurantId) => orders().reconcileExpired(restaurantId),
    runAgent: (ctx) => runAgent(ctx, { llm: claudeLlm(), orders: orders() }),
    wa: { sendText: sendTextForRestaurant, sendImage: sendImageForRestaurant },
    demo: env.DEMO_CHARGE_CENTS !== undefined,
    demoChargeCents: env.DEMO_CHARGE_CENTS,
  });
  return handler(msg);
}
