import { describe, expect, it, vi } from "vitest";
import { runAgent, type AgentContext, type AgentOrders, type LlmClient, type LlmResponse } from "./agent";

const text = (value: string): LlmResponse => ({
  stop_reason: "end_turn",
  content: [{ type: "text", text: value }],
});

const toolCall = (name: string, input: unknown, id = `tu_${name}`, say?: string): LlmResponse => ({
  stop_reason: "tool_use",
  content: [...(say ? [{ type: "text" as const, text: say }] : []), { type: "tool_use", id, name, input }],
});

function scripted(...responses: LlmResponse[]) {
  const requests: Parameters<LlmClient["create"]>[0][] = [];
  let i = 0;
  const llm: LlmClient = {
    async create(req) {
      requests.push(structuredClone(req));
      return responses[Math.min(i++, responses.length - 1)];
    },
  };
  return { llm, requests };
}

function fakeOrders() {
  return {
    setDraft: vi.fn<AgentOrders["setDraft"]>(async () => ({
      ok: true,
      orderId: "o1",
      lines: [{ name: "Torta de milanesa", qty: 2, subtotalCents: 12000 }],
      totalCents: 12000,
      missing: [],
    })),
    confirmAndCharge: vi.fn<AgentOrders["confirmAndCharge"]>(async () => ({
      status: "charged",
      orderNumber: 7,
      chargedCents: 12000,
    })),
    requestQr: vi.fn<AgentOrders["requestQr"]>(async () => ({ status: "sent", orderNumber: 7 })),
  };
}

const ctx: AgentContext = {
  restaurant: { id: "rest-1", name: "Fonda Doña Mary" },
  customerId: "cust-1",
  menu: {
    menuId: "menu-1",
    imageUrl: null,
    dishes: [
      { id: "dish-torta", name: "Torta de milanesa", description: "Con frijoles", priceCents: 6000, available: true },
      { id: "dish-agua", name: "Agua de jamaica", description: "", priceCents: 2500, available: false },
    ],
  },
  history: [{ role: "user", text: "Quiero dos tortas para llevar" }],
  demo: false,
};

const lastToolResult = (req: Parameters<LlmClient["create"]>[0]) => {
  const last = req.messages.at(-1)!;
  if (!last.content || typeof last.content === "string") throw new Error("expected tool results");
  const block = last.content[0];
  if (block.type !== "tool_result") throw new Error("expected tool_result");
  return { ...block, json: JSON.parse(String(block.content)) };
};

describe("runAgent", () => {
  it("runs set_order with the ids the model gave and returns the final text", async () => {
    const orders = fakeOrders();
    const { llm, requests } = scripted(
      toolCall("set_order", { items: [{ dish_id: "dish-torta", qty: 2, notes: "sin cebolla" }], service: "llevar" }),
      text("Son 2 tortas para llevar, $120.00. ¿Confirmas?"),
    );
    const { reply } = await runAgent(ctx, { llm, orders });
    expect(reply).toBe("Son 2 tortas para llevar, $120.00. ¿Confirmas?");
    expect(orders.setDraft).toHaveBeenCalledWith({
      restaurantId: "rest-1",
      customerId: "cust-1",
      items: [{ dishId: "dish-torta", qty: 2, notes: "sin cebolla" }],
      service: "llevar",
      tableLabel: undefined,
    });
    expect(requests).toHaveLength(2);
    const result = lastToolResult(requests[1]);
    expect(result.tool_use_id).toBe("tu_set_order");
    expect(result.json).toMatchObject({ ok: true, totalCents: 12000, total: "$120.00" });
  });

  it("shows the model the menu with ids and what is sold out", async () => {
    const { llm, requests } = scripted(text("Hola"));
    await runAgent(ctx, { llm, orders: fakeOrders() });
    const { system, tools, messages } = requests[0];
    expect(system).toContain("Fonda Doña Mary");
    expect(system).toContain("dish-torta");
    expect(system).toContain("$60.00");
    expect(system).toMatch(/dish-agua.*agotado/i);
    expect(tools.map((t) => t.name)).toEqual(["set_order", "confirm_and_charge", "send_qr"]);
    expect(messages).toEqual([{ role: "user", content: "Quiero dos tortas para llevar" }]);
  });

  it("mentions the demo charge amount only in demo mode", async () => {
    const normal = scripted(text("Hola"));
    await runAgent(ctx, { llm: normal.llm, orders: fakeOrders() });
    expect(normal.requests[0].system).not.toMatch(/demostración/i);
    const demo = scripted(text("Hola"));
    await runAgent({ ...ctx, demo: true, demoChargeCents: 1 }, { llm: demo.llm, orders: fakeOrders() });
    expect(demo.requests[0].system).toMatch(/cargo real será de \$0\.01/);
  });

  it("charges and sends the QR through the service", async () => {
    const orders = fakeOrders();
    const { llm, requests } = scripted(
      toolCall("confirm_and_charge", {}),
      toolCall("send_qr", {}),
      text("Listo, te mandé el cobro y también un QR."),
    );
    await runAgent(ctx, { llm, orders });
    expect(orders.confirmAndCharge).toHaveBeenCalledWith({ restaurantId: "rest-1", customerId: "cust-1" });
    expect(orders.requestQr).toHaveBeenCalledWith({ restaurantId: "rest-1", customerId: "cust-1" });
    expect(lastToolResult(requests[1]).json).toEqual({ status: "charged", orderNumber: 7, chargedCents: 12000 });
  });

  it("stops after 5 rounds of tools and still answers", async () => {
    const orders = fakeOrders();
    const { llm, requests } = scripted(toolCall("set_order", { items: [{ dish_id: "dish-torta", qty: 1 }] }));
    const { reply } = await runAgent(ctx, { llm, orders });
    expect(orders.setDraft).toHaveBeenCalledTimes(5);
    expect(requests).toHaveLength(6);
    expect(reply.length).toBeGreaterThan(0);
  });

  it("answers unknown tools with an error and keeps going", async () => {
    const { llm, requests } = scripted(toolCall("delete_everything", {}), text("Perdón, ¿qué te sirvo?"));
    const { reply } = await runAgent(ctx, { llm, orders: fakeOrders() });
    expect(reply).toBe("Perdón, ¿qué te sirvo?");
    expect(lastToolResult(requests[1]).json).toEqual({ error: "unknown_tool" });
  });

  it("reports malformed tool input instead of calling the service", async () => {
    const orders = fakeOrders();
    const { llm, requests } = scripted(toolCall("set_order", { items: "dos tortas" }), text("¿Me repites?"));
    await runAgent(ctx, { llm, orders });
    expect(orders.setDraft).not.toHaveBeenCalled();
    expect(lastToolResult(requests[1]).json).toMatchObject({ error: "invalid_input" });
  });

  it("turns a failing tool into an error result rather than crashing", async () => {
    const orders = fakeOrders();
    orders.confirmAndCharge.mockRejectedValueOnce(new Error("db down"));
    const { llm, requests } = scripted(toolCall("confirm_and_charge", {}), text("Tuve un problema con el cobro."));
    const { reply } = await runAgent(ctx, { llm, orders });
    expect(reply).toBe("Tuve un problema con el cobro.");
    expect(lastToolResult(requests[1])).toMatchObject({ is_error: true });
  });

  it("starts the conversation at the first customer message and skips empty ones", async () => {
    const { llm, requests } = scripted(text("Hola"));
    await runAgent(
      {
        ...ctx,
        history: [
          { role: "assistant", text: "Este es el menú de hoy" },
          { role: "user", text: "" },
          { role: "user", text: "Hola" },
          { role: "assistant", text: "¡Hola! ¿Qué te sirvo?" },
          { role: "user", text: "Una torta" },
        ],
      },
      { llm, orders: fakeOrders() },
    );
    expect(requests[0].messages).toEqual([
      { role: "user", content: "Hola" },
      { role: "assistant", content: "¡Hola! ¿Qué te sirvo?" },
      { role: "user", content: "Una torta" },
    ]);
  });

  it("throws when the model refuses or says nothing", async () => {
    const refused = scripted({ stop_reason: "refusal", content: [] });
    await expect(runAgent(ctx, { llm: refused.llm, orders: fakeOrders() })).rejects.toThrow();
  });
});
