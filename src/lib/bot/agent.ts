import {
  isStepCount,
  ToolLoopAgent,
  tool,
  type LanguageModel,
  type ModelMessage,
  type SystemModelMessage,
} from "ai";
import { z } from "zod";
import { formatMXN } from "@/lib/domain/money";
import { formatDateTime } from "@/lib/domain/time";
import type { OrdersService } from "@/lib/orders";
import { buildContext, buildSystemPrompt, SYSTEM_NOTICE_PREFIX, type CustomerOrder, type MenuForBot } from "./prompt";

export type { CustomerOrder, MenuForBot } from "./prompt";

export type AgentOrders = Pick<OrdersService, "setDraft" | "confirmAndCharge" | "requestQr">;

/** One stored chat message. `messages` is the bot's full turn when it was saved with one. */
export type HistoryEntry = {
  role: "user" | "assistant";
  text: string;
  /** When the message was stored (ISO). */
  at?: string;
  messages?: ModelMessage[];
  /** The server sent this (pago, QR, menú, agradecimiento). It is not the model's own reply. */
  automatic?: boolean;
};

export type AgentContext = {
  restaurant: { id: string; name: string; tone?: string | null; collector?: { holderName: string; clabeLast4: string } | null };
  customerId: string;
  menu: MenuForBot;
  history: HistoryEntry[];
  /** The customer's latest orders, newest first. */
  orders?: CustomerOrder[];
  now?: Date;
  demo: boolean;
  demoChargeCents?: number;
  /** Whether this run should stay quiet by now: the customer wrote again or the owner took over. */
  superseded?: () => Promise<boolean>;
};

/** The run was dropped halfway and nothing should be said to the customer. */
export class SupersededError extends Error {
  constructor() {
    super("Otro mensaje o la fonda se adelantó a esta respuesta");
    this.name = "SupersededError";
  }
}

/** A model id routed through AI Gateway (e.g. "anthropic/claude-sonnet-5.5"), or a test model. */
export type AgentDeps = { model: LanguageModel; orders: AgentOrders };

export type AgentReply = {
  reply: string;
  /** The turn to store with the reply, so the next one sees the tool calls and results. */
  messages: ModelMessage[];
};

/** Five rounds of tools and one last step that can only answer. */
const MAX_STEPS = 6;

/** Who the tools act for. Comes from the server, never from the model. */
const customerContext = z.object({ restaurantId: z.string(), customerId: z.string() });

/** Whether a run may still act. `charged` is set by the tools once the customer has a charge to pay. */
type Run = { charged: boolean; superseded: () => Promise<boolean> };

/** Once it stops a run stays stopped, and once it charged it always goes on to tell the customer. */
function startRun(ctx: AgentContext): Run {
  let stopped = false;
  const run: Run = {
    charged: false,
    superseded: async () => {
      if (run.charged) return false;
      stopped ||= (await ctx.superseded?.()) ?? false;
      return stopped;
    },
  };
  return run;
}

/**
 * Wraps a tool. It does nothing in a run that was superseded, so an old run cannot overwrite
 * or charge what a newer one is doing. A failure is logged and rethrown, so the model gets
 * the error and can tell the customer.
 */
function guarded<I, O>(
  name: string,
  run: Run,
  execute: (input: I, ids: z.infer<typeof customerContext>) => Promise<O>,
) {
  return async (input: I, { context }: { context: z.infer<typeof customerContext> }) => {
    try {
      if (await run.superseded()) return { status: "superseded" as const };
      return await execute(input, context);
    } catch (err) {
      console.error(`[bot] la herramienta ${name} falló`, err);
      throw err;
    }
  };
}

export function orderTools(orders: AgentOrders, run: Run, codi: boolean) {
  return {
    set_order: tool({
      description:
        "Guarda el pedido del cliente y devuelve sus líneas con subtotales, notas y el total. Reemplaza el pedido anterior, así que manda siempre la lista completa de platillos. Llámala cada vez que el cliente pida, cambie o quite algo.",
      inputSchema: z.object({
        items: z
          .array(
            z.object({
              dish_id: z.string().min(1).describe("El id del platillo, tal como aparece en el menú."),
              qty: z.number().int().describe("Cantidad, de 1 a 50."),
              notes: z
                .string()
                .nullish()
                .describe("Indicación exacta del cliente para este platillo, como 'sin cebolla'. Omítela si no dijo ninguna."),
            }),
          )
          .describe("Todos los platillos del pedido en este momento."),
      }),
      contextSchema: customerContext,
      execute: guarded("set_order", run, async (input: SetOrderInput, ids) => {
        const result = await orders.setDraft({
          ...ids,
          items: input.items.map((i) => ({ dishId: i.dish_id, qty: i.qty, notes: i.notes ?? undefined })),
        });
        if (!result.ok) return result;
        // Amounts come formatted so the model quotes them instead of doing arithmetic.
        return {
          ...result,
          lines: result.lines.map((l) => ({ ...l, subtotal: formatMXN(l.subtotalCents) })),
          total: formatMXN(result.totalCents),
        };
      }),
    }),
    confirm_and_charge: tool({
      description: codi
        ? "Cierra el pedido y manda la solicitud de cobro CoDi a la app del banco del cliente, a la CLABE de la fonda. Llámala solo después de que el cliente haya confirmado con un sí claro el pedido, el total y quién cobra."
        : "Cierra el pedido para que se pague en la caja. No manda un cobro ni un QR. Llámala solo después de que el cliente haya confirmado con un sí claro el pedido y el total.",
      inputSchema: z.object({}),
      contextSchema: customerContext,
      execute: guarded("confirm_and_charge", run, async (_: unknown, ids) => {
        const result = await orders.confirmAndCharge(ids);
        if (result.status === "charged" || result.status === "pay_at_counter") run.charged = true;
        return result;
      }),
    }),
    send_qr: tool({
      description: codi
        ? "Manda al cliente, como imagen en este chat, un código QR de CoDi para pagar su pedido. Úsala cuando no le llegue la notificación de cobro, cuando su número no sea mexicano o cuando prefiera pagar con QR. Si todavía no hay un cobro en curso, úsala solo después de que haya confirmado con un sí claro el pedido y el total."
        : "No la uses. CoDi no está activo y el pedido se paga en la caja.",
      inputSchema: z.object({}),
      contextSchema: customerContext,
      execute: guarded("send_qr", run, async (_: unknown, ids) => {
        const result = await orders.requestQr(ids);
        if (result.status === "sent") run.charged = true;
        return result;
      }),
    }),
  };
}

type SetOrderInput = {
  items: { dish_id: string; qty: number; notes?: string | null }[];
};

/** The ordering agent for one customer: Claude through AI Gateway, with the three order tools. */
export function createOrderAgent(ctx: AgentContext, deps: AgentDeps, run: Run = startRun(ctx)) {
  const ids = { restaurantId: ctx.restaurant.id, customerId: ctx.customerId };
  const instructions: SystemModelMessage[] = [
    {
      role: "system",
      content: buildSystemPrompt({
        restaurantName: ctx.restaurant.name,
        menu: ctx.menu,
        demo: ctx.demo,
        demoChargeCents: ctx.demoChargeCents,
        tone: ctx.restaurant.tone,
        collector: ctx.restaurant.collector,
      }),
      // Tools and this prompt are the same for every customer of the day, so they cache.
      providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } },
    },
    // After the cache breakpoint: changes on every message.
    { role: "system", content: buildContext(ctx.now ?? new Date(), ctx.orders ?? []) },
  ];
  return new ToolLoopAgent({
    model: deps.model,
    instructions,
    tools: orderTools(deps.orders, run, Boolean(ctx.restaurant.collector)),
    toolsContext: { set_order: ids, confirm_and_charge: ids, send_qr: ids },
    stopWhen: [isStepCount(MAX_STEPS), () => run.superseded()],
    // stopWhen is checked after a step's tools run, so the last step must not run any:
    // a confirm_and_charge there would charge the customer and then say "me enredé".
    prepareStep: ({ stepNumber }) =>
      stepNumber === MAX_STEPS - 1 ? { activeTools: [], toolChoice: "none" as const } : {},
    // A WhatsApp reply should arrive in seconds; taking an order is not deep reasoning.
    reasoning: "low",
  });
}

/** History as model messages: non-empty, starting at the first customer message. */
export function toModelMessages(history: HistoryEntry[]): ModelMessage[] {
  const messages = history.flatMap((m): ModelMessage[] => {
    // A system notice is not an assistant turn: the model was apologizing for texts it never wrote.
    if (m.automatic) {
      if (!m.text.trim()) return [];
      return [{ role: "user", content: `${SYSTEM_NOTICE_PREFIX} ${m.text}` }];
    }
    if (m.messages?.length) return m.messages;
    if (!m.text.trim()) return [];
    if (m.role === "assistant") return [{ role: "assistant", content: m.text }];
    // Only the customer's side is stamped, so the model does not learn to stamp its replies.
    return [{ role: "user", content: m.at ? `[${formatDateTime(m.at)}] ${m.text}` : m.text }];
  });
  const first = messages.findIndex((m) => m.role === "user");
  return first === -1 ? [] : messages.slice(first);
}

/**
 * The turn as it is stored. Reasoning is dropped: its signature only holds for the model
 * that wrote it, and the turn may be replayed to another one.
 */
function storable(messages: ModelMessage[]): ModelMessage[] {
  return messages.flatMap((m): ModelMessage[] => {
    if (m.role !== "assistant" || typeof m.content === "string") return [m];
    const content = m.content.filter((part) => part.type !== "reasoning");
    return content.length ? [{ ...m, content }] : [];
  });
}

/**
 * Answers the customer's latest message, taking and charging the order through the tools.
 * Throws SupersededError when `ctx.superseded` turned true before anything was charged.
 */
export async function runAgent(ctx: AgentContext, deps: AgentDeps): Promise<AgentReply> {
  const messages = toModelMessages(ctx.history);
  if (messages.length === 0) throw new Error("No hay mensaje del cliente que responder");

  const run = startRun(ctx);
  const result = await createOrderAgent(ctx, deps, run).generate({ messages });
  if (await run.superseded()) throw new SupersededError();

  // The last step cannot call tools, so a turn always ends in text unless the model failed.
  const reply = result.text.trim();
  if (!reply) throw new Error(`El modelo no respondió texto (finishReason: ${result.finishReason})`);
  return { reply, messages: storable(result.responseMessages) };
}
