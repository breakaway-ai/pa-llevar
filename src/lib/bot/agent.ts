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
  restaurant: { id: string; name: string; tableCount?: number | null; tone?: string | null };
  customerId: string;
  menu: MenuForBot;
  history: HistoryEntry[];
  /** The customer's latest orders, newest first. */
  orders?: CustomerOrder[];
  now?: Date;
  demo: boolean;
  demoChargeCents?: number;
};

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

/** Logs a failing tool and rethrows, so the model gets the error and can tell the customer. */
function logged<I, O>(name: string, run: (input: I, ids: z.infer<typeof customerContext>) => Promise<O>) {
  return async (input: I, { context }: { context: z.infer<typeof customerContext> }) => {
    try {
      return await run(input, context);
    } catch (err) {
      console.error(`[bot] la herramienta ${name} falló`, err);
      throw err;
    }
  };
}

export function orderTools(orders: AgentOrders) {
  return {
    set_order: tool({
      description:
        "Guarda el pedido del cliente y devuelve sus líneas con subtotales, notas, el total y los datos que faltan. Reemplaza el pedido anterior, así que manda siempre la lista completa de platillos. Llámala cada vez que el cliente pida, cambie o quite algo, y cuando diga si es para mesa o para llevar. Si responde tableError, esa mesa no existe. Con tab true, una mesa completa pasa a la cocina en cuenta (onAccount) y no se cobra todavía.",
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
        service: z
          .enum(["mesa", "llevar"])
          .nullish()
          .describe("mesa si come en la fonda, llevar si es para llevar. Omítelo si todavía no lo dice."),
        table: z
          .union([z.string(), z.number()])
          .nullish()
          .describe(
            "Número de mesa, solo cuando service es mesa. Si la fonda tiene mesas configuradas, tiene que estar en ese rango.",
          ),
        tab: z
          .boolean()
          .nullish()
          .describe(
            "true si come en mesa y abre cuenta o sigue agregando a su cuenta. false si va a pagar este pedido ahora. Omítelo si todavía no lo dice. Nunca true para llevar.",
          ),
      }),
      contextSchema: customerContext,
      execute: logged("set_order", async (input: SetOrderInput, ids) => {
        const result = await orders.setDraft({
          ...ids,
          items: input.items.map((i) => ({ dishId: i.dish_id, qty: i.qty, notes: i.notes ?? undefined })),
          service: input.service ?? undefined,
          tableLabel: input.table == null ? undefined : String(input.table),
          tab: input.tab === true ? true : input.tab === false ? false : undefined,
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
      description:
        "Cierra el pedido y manda un solo cobro CoDi a la app del banco del cliente, por el total. Llámala solo después de un sí claro. En una cuenta abierta, solo cuando pidió la cuenta y confirmó el total.",
      inputSchema: z.object({}),
      contextSchema: customerContext,
      execute: logged("confirm_and_charge", (_: unknown, ids) => orders.confirmAndCharge(ids)),
    }),
    send_qr: tool({
      description:
        "Manda al cliente, como imagen en este chat, un código QR de CoDi para pagar su pedido. Úsala cuando no le llegue la notificación de cobro, cuando su número no sea mexicano o cuando prefiera pagar con QR.",
      inputSchema: z.object({}),
      contextSchema: customerContext,
      execute: logged("send_qr", (_: unknown, ids) => orders.requestQr(ids)),
    }),
  };
}

type SetOrderInput = {
  items: { dish_id: string; qty: number; notes?: string | null }[];
  service?: "mesa" | "llevar" | null;
  table?: string | number | null;
  tab?: boolean | null;
};

/** The ordering agent for one customer: Claude through AI Gateway, with the three order tools. */
export function createOrderAgent(ctx: AgentContext, deps: AgentDeps) {
  const ids = { restaurantId: ctx.restaurant.id, customerId: ctx.customerId };
  const instructions: SystemModelMessage[] = [
    {
      role: "system",
      content: buildSystemPrompt({
        restaurantName: ctx.restaurant.name,
        menu: ctx.menu,
        demo: ctx.demo,
        demoChargeCents: ctx.demoChargeCents,
        tableCount: ctx.restaurant.tableCount,
        tone: ctx.restaurant.tone,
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
    tools: orderTools(deps.orders),
    toolsContext: { set_order: ids, confirm_and_charge: ids, send_qr: ids },
    stopWhen: isStepCount(MAX_STEPS),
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

/** Answers the customer's latest message, taking and charging the order through the tools. */
export async function runAgent(ctx: AgentContext, deps: AgentDeps): Promise<AgentReply> {
  const messages = toModelMessages(ctx.history);
  if (messages.length === 0) throw new Error("No hay mensaje del cliente que responder");

  const result = await createOrderAgent(ctx, deps).generate({ messages });

  // The last step cannot call tools, so a turn always ends in text unless the model failed.
  const reply = result.text.trim();
  if (!reply) throw new Error(`El modelo no respondió texto (finishReason: ${result.finishReason})`);
  return { reply, messages: storable(result.responseMessages) };
}
