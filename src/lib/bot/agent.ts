import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { formatMXN } from "@/lib/domain/money";
import type { OrdersService } from "@/lib/orders";
import { buildSystemPrompt, type MenuForBot } from "./prompt";

export type { MenuForBot } from "./prompt";

type MessageParam = Anthropic.Beta.BetaMessageParam;
type Tool = Anthropic.Beta.BetaTool;

export type LlmRequest = { system: string; tools: Tool[]; messages: MessageParam[] };
export type LlmResponse = {
  stop_reason: Anthropic.Beta.BetaStopReason | null;
  /** The assistant turn, in the shape it is sent back on the next request. */
  content: Anthropic.Beta.BetaContentBlockParam[];
};

/** One model call. The real one talks to Claude; tests script the answers. */
export type LlmClient = { create(req: LlmRequest): Promise<LlmResponse> };

export type AgentOrders = Pick<OrdersService, "setDraft" | "confirmAndCharge" | "requestQr">;

export type AgentContext = {
  restaurant: { id: string; name: string };
  customerId: string;
  menu: MenuForBot;
  history: { role: "user" | "assistant"; text: string }[];
  demo: boolean;
  demoChargeCents?: number;
};

export type AgentDeps = { llm: LlmClient; orders: AgentOrders };

const MAX_TOOL_ROUNDS = 5;
const OUT_OF_ROUNDS_REPLY = "Perdón, me enredé con tu pedido. ¿Me lo repites en un solo mensaje, por favor?";

const TOOLS: Tool[] = [
  {
    name: "set_order",
    description:
      "Guarda el pedido del cliente y devuelve sus líneas con subtotales, el total y los datos que faltan. Reemplaza el pedido anterior, así que manda siempre la lista completa de platillos. Llámala cada vez que el cliente pida, cambie o quite algo, y cuando diga si es para mesa o para llevar.",
    input_schema: {
      type: "object",
      properties: {
        items: {
          type: "array",
          description: "Todos los platillos del pedido en este momento.",
          items: {
            type: "object",
            properties: {
              dish_id: { type: "string", description: "El id del platillo, tal como aparece en el menú." },
              qty: { type: "integer", description: "Cantidad, de 1 a 50." },
              notes: { type: "string", description: "Indicaciones del cliente para este platillo, si las dio." },
            },
            required: ["dish_id", "qty"],
            additionalProperties: false,
          },
        },
        service: {
          type: "string",
          enum: ["mesa", "llevar"],
          description: "mesa si come en la fonda, llevar si es para llevar. Omítelo si todavía no lo dice.",
        },
        table: { type: "string", description: "Número o nombre de la mesa, solo cuando service es mesa." },
      },
      required: ["items"],
      additionalProperties: false,
    },
  },
  {
    name: "confirm_and_charge",
    description:
      "Cierra el pedido y manda la solicitud de cobro CoDi a la app del banco del cliente. Llámala solo después de que el cliente haya confirmado con un sí claro el pedido y el total.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "send_qr",
    description:
      "Manda al cliente, como imagen en este chat, un código QR de CoDi para pagar su pedido. Úsala cuando no le llegue la notificación de cobro, cuando su número no sea mexicano o cuando prefiera pagar con QR.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
];

const setOrderInput = z.object({
  items: z.array(
    z.object({ dish_id: z.string().min(1), qty: z.number(), notes: z.string().nullish() }),
  ),
  service: z.enum(["mesa", "llevar"]).nullish(),
  table: z.union([z.string(), z.number()]).nullish(),
});

async function runTool(name: string, input: unknown, ctx: AgentContext, orders: AgentOrders): Promise<unknown> {
  const ids = { restaurantId: ctx.restaurant.id, customerId: ctx.customerId };
  switch (name) {
    case "set_order": {
      const parsed = setOrderInput.safeParse(input);
      if (!parsed.success) {
        return { error: "invalid_input", detail: parsed.error.issues.map((i) => i.message).join("; ") };
      }
      const result = await orders.setDraft({
        ...ids,
        items: parsed.data.items.map((i) => ({ dishId: i.dish_id, qty: i.qty, notes: i.notes ?? undefined })),
        service: parsed.data.service ?? undefined,
        tableLabel: parsed.data.table == null ? undefined : String(parsed.data.table),
      });
      if (!result.ok) return result;
      // Amounts come formatted so the model quotes them instead of doing arithmetic.
      return {
        ...result,
        lines: result.lines.map((l) => ({ ...l, subtotal: formatMXN(l.subtotalCents) })),
        total: formatMXN(result.totalCents),
      };
    }
    case "confirm_and_charge":
      return orders.confirmAndCharge(ids);
    case "send_qr":
      return orders.requestQr(ids);
    default:
      return { error: "unknown_tool" };
  }
}

/** History as API messages: non-empty, starting at the first customer message. */
function toMessages(history: AgentContext["history"]): MessageParam[] {
  const messages = history
    .filter((m) => m.text.trim().length > 0)
    .map((m): MessageParam => ({ role: m.role, content: m.text }));
  const first = messages.findIndex((m) => m.role === "user");
  return first === -1 ? [] : messages.slice(first);
}

function textOf(content: LlmResponse["content"]): string {
  return content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("\n")
    .trim();
}

/** Answers the customer's latest message, taking and charging the order through the tools. */
export async function runAgent(ctx: AgentContext, deps: AgentDeps): Promise<{ reply: string }> {
  const system = buildSystemPrompt({ restaurantName: ctx.restaurant.name, menu: ctx.menu,
    demo: ctx.demo,
    demoChargeCents: ctx.demoChargeCents,
  });
  const messages = toMessages(ctx.history);
  if (messages.length === 0) throw new Error("No hay mensaje del cliente que responder");

  for (let round = 0; ; round++) {
    const response = await deps.llm.create({ system, tools: TOOLS, messages });
    if (response.stop_reason === "refusal") throw new Error("El modelo se negó a responder");

    const calls = response.content.flatMap((block) => (block.type === "tool_use" ? [block] : []));
    if (calls.length === 0) {
      const reply = textOf(response.content);
      if (!reply) throw new Error(`El modelo no respondió texto (stop_reason: ${response.stop_reason})`);
      return { reply };
    }
    if (round >= MAX_TOOL_ROUNDS) return { reply: textOf(response.content) || OUT_OF_ROUNDS_REPLY };

    messages.push({ role: "assistant", content: response.content });
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const call of calls) {
      try {
        const result = await runTool(call.name, call.input, ctx, deps.orders);
        results.push({ type: "tool_result", tool_use_id: call.id, content: JSON.stringify(result) });
      } catch (err) {
        console.error(`[bot] la herramienta ${call.name} falló`, err);
        results.push({
          type: "tool_result",
          tool_use_id: call.id,
          content: JSON.stringify({ error: "internal_error" }),
          is_error: true,
        });
      }
    }
    messages.push({ role: "user", content: results });
  }
}
