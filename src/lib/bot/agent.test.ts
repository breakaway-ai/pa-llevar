import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { runAgent, SupersededError, type AgentContext, type AgentOrders } from "./agent";

type Generate = Awaited<ReturnType<MockLanguageModelV4["doGenerate"]>>;
type Call = MockLanguageModelV4["doGenerateCalls"][number];

const usage: Generate["usage"] = {
  inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 5, text: 5, reasoning: undefined },
};

const text = (value: string): Generate => ({
  content: [{ type: "text", text: value }],
  finishReason: { unified: "stop", raw: undefined },
  usage,
  warnings: [],
});

const toolCall = (toolName: string, input: unknown, toolCallId = `tu_${toolName}`): Generate => ({
  content: [{ type: "tool-call", toolCallId, toolName, input: JSON.stringify(input) }],
  finishReason: { unified: "tool-calls", raw: undefined },
  usage,
  warnings: [],
});

/** A model that answers with the given responses in order, repeating the last one. */
function scripted(...responses: Generate[]) {
  let i = 0;
  const model = new MockLanguageModelV4({
    doGenerate: async () => responses[Math.min(i++, responses.length - 1)],
  });
  return { model, calls: model.doGenerateCalls };
}

function fakeOrders() {
  return {
    setDraft: vi.fn<AgentOrders["setDraft"]>(async () => ({
      ok: true,
      orderId: "o1",
      lines: [{ name: "Torta de milanesa", qty: 2, subtotalCents: 12000, notes: "sin cebolla" }],
      totalCents: 12000,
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

const system = (call: Call) => call.prompt.flatMap((m) => (m.role === "system" ? [m.content] : []));
const turns = (call: Call) => call.prompt.filter((m) => m.role !== "system");

/** The last tool result the model was sent. */
function lastToolResult(call: Call) {
  const last = call.prompt.at(-1)!;
  if (last.role !== "tool") throw new Error("expected tool results");
  const part = last.content.at(-1)!;
  if (part.type !== "tool-result") throw new Error("expected tool-result");
  return part;
}

describe("runAgent", () => {
  it("runs set_order for this customer and returns the final text", async () => {
    const orders = fakeOrders();
    const { model, calls } = scripted(
      toolCall("set_order", { items: [{ dish_id: "dish-torta", qty: 2, notes: "sin cebolla" }] }),
      text("Son 2 tortas para llevar, $120.00. ¿Confirmas?"),
    );
    const { reply } = await runAgent(ctx, { model, orders });
    expect(reply).toBe("Son 2 tortas para llevar, $120.00. ¿Confirmas?");
    expect(orders.setDraft).toHaveBeenCalledWith({
      restaurantId: "rest-1",
      customerId: "cust-1",
      items: [{ dishId: "dish-torta", qty: 2, notes: "sin cebolla" }],
    });
    expect(calls).toHaveLength(2);
    const result = lastToolResult(calls[1]);
    expect(result.toolCallId).toBe("tu_set_order");
    expect(result.output).toMatchObject({
      type: "json",
      value: {
        ok: true,
        totalCents: 12000,
        total: "$120.00",
        lines: [{ name: "Torta de milanesa", qty: 2, notes: "sin cebolla", subtotal: "$120.00" }],
      },
    });
  });

  it("shows the model the menu with ids and what is sold out, and caches that prompt", async () => {
    const { model, calls } = scripted(text("Hola"));
    await runAgent(ctx, { model, orders: fakeOrders() });
    const [prompt, context] = system(calls[0]);
    expect(prompt).toContain("Fonda Doña Mary");
    expect(prompt).toContain("dish-torta");
    expect(prompt).toContain("$60.00");
    expect(prompt).toMatch(/dish-agua.*agotado/i);
    expect(context).toMatch(/## Fecha y hora/);
    expect(calls[0].prompt[0].providerOptions).toEqual({ anthropic: { cacheControl: { type: "ephemeral" } } });
    expect(calls[0].prompt[1].providerOptions).toBeUndefined();
    expect(calls[0].tools?.map((t) => t.name)).toEqual(["set_order", "confirm_and_charge", "send_qr"]);
    expect(turns(calls[0])).toEqual([
      { role: "user", content: [{ type: "text", text: "Quiero dos tortas para llevar" }] },
    ]);
  });

  it("mentions the demo charge amount only in demo mode", async () => {
    const normal = scripted(text("Hola"));
    await runAgent(ctx, { model: normal.model, orders: fakeOrders() });
    expect(system(normal.calls[0])[0]).not.toMatch(/demostración/i);
    const demo = scripted(text("Hola"));
    await runAgent(
      {
        ...ctx,
        demo: true,
        demoChargeCents: 1,
        restaurant: { ...ctx.restaurant, collector: { holderName: "María López", clabeLast4: "5713" } },
      },
      { model: demo.model, orders: fakeOrders() },
    );
    expect(system(demo.calls[0])[0]).toMatch(/cobro de demostración es de \$0\.01/);
  });

  it("charges and sends the QR through the service", async () => {
    const orders = fakeOrders();
    const { model, calls } = scripted(
      toolCall("confirm_and_charge", {}),
      toolCall("send_qr", {}),
      text("Listo, te mandé el cobro y también un QR."),
    );
    await runAgent(ctx, { model, orders });
    expect(orders.confirmAndCharge).toHaveBeenCalledWith({ restaurantId: "rest-1", customerId: "cust-1" });
    expect(orders.requestQr).toHaveBeenCalledWith({ restaurantId: "rest-1", customerId: "cust-1" });
    expect(lastToolResult(calls[1]).output).toEqual({
      type: "json",
      value: { status: "charged", orderNumber: 7, chargedCents: 12000 },
    });
  });

  describe("when the customer writes again or the owner steps in", () => {
    /** Superseded from the nth check on. There is one before each tool, one after it and one at the end. */
    const from = (n: number) => {
      let checks = 0;
      return async () => ++checks >= n;
    };
    const set = toolCall("set_order", { items: [{ dish_id: "dish-torta", qty: 1 }] });

    it("drops the answer", async () => {
      const { model } = scripted(text("¿Qué te sirvo?"));
      await expect(runAgent({ ...ctx, superseded: from(1) }, { model, orders: fakeOrders() })).rejects.toThrow(
        SupersededError,
      );
    });

    it("neither saves nor charges, and stops calling the model", async () => {
      for (const call of [set, toolCall("confirm_and_charge", {}), toolCall("send_qr", {})]) {
        const orders = fakeOrders();
        const { model, calls } = scripted(call, text("Listo"));
        await expect(runAgent({ ...ctx, superseded: from(1) }, { model, orders })).rejects.toThrow(SupersededError);
        expect(orders.setDraft).not.toHaveBeenCalled();
        expect(orders.confirmAndCharge).not.toHaveBeenCalled();
        expect(orders.requestQr).not.toHaveBeenCalled();
        expect(calls).toHaveLength(1);
      }
    });

    it("stops between two tools", async () => {
      const orders = fakeOrders();
      const { model } = scripted(set, toolCall("confirm_and_charge", {}), text("Listo"));
      await expect(runAgent({ ...ctx, superseded: from(3) }, { model, orders })).rejects.toThrow(SupersededError);
      expect(orders.setDraft).toHaveBeenCalledTimes(1);
      expect(orders.confirmAndCharge).not.toHaveBeenCalled();
    });

    it("still tells the customer about a charge that already went out", async () => {
      for (const name of ["confirm_and_charge", "send_qr"]) {
        const { model } = scripted(toolCall(name, {}), text("Autorízalo en tu banco."));
        const { reply } = await runAgent({ ...ctx, superseded: from(2) }, { model, orders: fakeOrders() });
        expect(reply).toBe("Autorízalo en tu banco.");
      }
    });
  });

  it("lets the last of 6 steps answer but not run tools", async () => {
    const orders = fakeOrders();
    const set = toolCall("set_order", { items: [{ dish_id: "dish-torta", qty: 1 }] });
    const { model, calls } = scripted(set, set, set, set, set, text("¿Me repites tu pedido?"));
    const { reply } = await runAgent(ctx, { model, orders });
    expect(calls).toHaveLength(6);
    expect(orders.setDraft).toHaveBeenCalledTimes(5);
    expect(calls[5].toolChoice).toEqual({ type: "none" });
    expect(calls[5].tools ?? []).toEqual([]);
    expect(reply).toBe("¿Me repites tu pedido?");
  });

  it("never charges on the last step, even if the model tries", async () => {
    const orders = fakeOrders();
    const set = toolCall("set_order", { items: [{ dish_id: "dish-torta", qty: 1 }] });
    const { model } = scripted(set, set, set, set, set, toolCall("confirm_and_charge", {}));
    await expect(runAgent(ctx, { model, orders })).rejects.toThrow();
    expect(orders.confirmAndCharge).not.toHaveBeenCalled();
  });

  it("accepts null notes, and ignores a table the model still sends", async () => {
    const orders = fakeOrders();
    const { model } = scripted(
      toolCall("set_order", { items: [{ dish_id: "dish-torta", qty: 1, notes: null }], service: "mesa", table: 4 }),
      text("Listo"),
    );
    await runAgent(ctx, { model, orders });
    expect(orders.setDraft).toHaveBeenCalledWith({
      restaurantId: "rest-1",
      customerId: "cust-1",
      items: [{ dishId: "dish-torta", qty: 1, notes: undefined }],
    });
  });

  it("reports malformed tool input instead of calling the service", async () => {
    const orders = fakeOrders();
    const { model, calls } = scripted(toolCall("set_order", { items: "dos tortas" }), text("¿Me repites?"));
    const { reply } = await runAgent(ctx, { model, orders });
    expect(reply).toBe("¿Me repites?");
    expect(orders.setDraft).not.toHaveBeenCalled();
    expect(lastToolResult(calls[1]).output.type).toMatch(/^error/);
  });

  it("turns a failing tool into an error result rather than crashing", async () => {
    const orders = fakeOrders();
    orders.confirmAndCharge.mockRejectedValueOnce(new Error("db down"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { model, calls } = scripted(toolCall("confirm_and_charge", {}), text("Tuve un problema con el cobro."));
    const { reply } = await runAgent(ctx, { model, orders });
    expect(reply).toBe("Tuve un problema con el cobro.");
    expect(lastToolResult(calls[1]).output.type).toMatch(/^error/);
    error.mockRestore();
  });

  it("returns the whole turn, tool calls included, to store with the reply", async () => {
    const { model } = scripted(
      toolCall("set_order", { items: [{ dish_id: "dish-torta", qty: 2 }] }),
      text("Son $120.00. ¿Confirmas?"),
    );
    const { messages } = await runAgent(ctx, { model, orders: fakeOrders() });
    expect(messages.map((m) => m.role)).toEqual(["assistant", "tool", "assistant"]);
    expect(messages.at(-1)).toMatchObject({
      role: "assistant",
      content: [{ type: "text", text: "Son $120.00. ¿Confirmas?" }],
    });
  });

  it("replays a stored turn instead of its text", async () => {
    const { model, calls } = scripted(text("Listo"));
    await runAgent(
      {
        ...ctx,
        history: [
          { role: "user", text: "Dos tortas" },
          {
            role: "assistant",
            text: "texto viejo",
            messages: [{ role: "assistant", content: [{ type: "text", text: "Son $120.00. ¿Confirmas?" }] }],
          },
          { role: "user", text: "Sí" },
        ],
      },
      { model, orders: fakeOrders() },
    );
    expect(turns(calls[0])[1]).toMatchObject({
      role: "assistant",
      content: [{ type: "text", text: "Son $120.00. ¿Confirmas?" }],
    });
  });

  it("shows a system notice as a notice, not as the bot's own reply", async () => {
    const { model, calls } = scripted(text("De nada"));
    await runAgent(
      {
        ...ctx,
        history: [
          { role: "user", text: "sí" },
          { role: "assistant", text: "✅ Pago recibido por $0.01.", automatic: true },
          { role: "user", text: "gracias" },
        ],
      },
      { model, orders: fakeOrders() },
    );
    expect(turns(calls[0])[1]).toEqual({
      role: "user",
      content: [{ type: "text", text: "[Aviso automático del sistema]: ✅ Pago recibido por $0.01." }],
    });
  });

  it("starts the conversation at the first customer message and skips empty ones", async () => {
    const { model, calls } = scripted(text("Hola"));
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
      { model, orders: fakeOrders() },
    );
    expect(turns(calls[0])).toEqual([
      { role: "user", content: [{ type: "text", text: "Hola" }] },
      { role: "assistant", content: [{ type: "text", text: "¡Hola! ¿Qué te sirvo?" }] },
      { role: "user", content: [{ type: "text", text: "Una torta" }] },
    ]);
  });

  it("tells the model the time and the real state of the customer's orders", async () => {
    const { model, calls } = scripted(text("Tu pedido ya se entregó"));
    await runAgent(
      {
        ...ctx,
        now: new Date("2026-12-06T19:05:00Z"),
        history: [
          { role: "user", text: "Dos tortas", at: "2026-12-05T20:00:00Z" },
          { role: "assistant", text: "Listo", at: "2026-12-05T20:01:00Z" },
          { role: "user", text: "¿Ya está mi pedido?", at: "2026-12-06T19:04:00Z" },
        ],
        orders: [
          {
            number: 7,
            status: "delivered",
            totalCents: 12000,
            createdAt: "2026-12-05T20:02:00Z",
            paidAt: "2026-12-05T20:03:00Z",
            items: ["2 Torta de milanesa"],
          },
        ],
      },
      { model, orders: fakeOrders() },
    );
    const context = system(calls[0])[1];
    expect(context).toContain("domingo, 6 de diciembre, 1:05 p.m.");
    expect(context).toMatch(/Pedido #7, hecho el sábado, 5 de diciembre.*ya se entregó.*2 Torta de milanesa.*\$120\.00/);
    expect(turns(calls[0])[0]).toEqual({
      role: "user",
      content: [{ type: "text", text: "[sábado, 5 de diciembre, 2:00 p.m.] Dos tortas" }],
    });
    expect(turns(calls[0])[1]).toEqual({ role: "assistant", content: [{ type: "text", text: "Listo" }] });
  });

  it("throws when the model says nothing", async () => {
    const { model } = scripted({ ...text(""), content: [] });
    await expect(runAgent(ctx, { model, orders: fakeOrders() })).rejects.toThrow();
  });
});
