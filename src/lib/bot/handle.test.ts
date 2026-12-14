import type { ModelMessage } from "ai";
import { describe, expect, it, vi } from "vitest";
import type { InboundMessage } from "@/lib/whatsapp/inbound";
import { SupersededError, type MenuForBot } from "./agent";
import { createInboundHandler, type BotDeps, type BotRepo } from "./handle";

const menu: MenuForBot = {
  menuId: "menu-1",
  imageUrl: "https://storage.test/menus/menu-1.png",
  dishes: [{ id: "dish-torta", name: "Torta", description: "", priceCents: 6000, available: true }],
};

const msg = (over: Partial<InboundMessage> = {}): InboundMessage => ({
  phoneNumberId: "PNID1",
  waId: "5215512345678",
  profileName: "Ana",
  waMessageId: "wamid.IN1",
  kind: "text",
  text: "Hola",
  ...over,
});

function setup(
  opts: {
    menu?: MenuForBot | null;
    recentInbound?: number;
    latest?: boolean;
    paused?: boolean;
    history?: { role: "user" | "assistant"; text: string }[];
    debounceMs?: number;
  } = {},
) {
  const sent: { kind: "text" | "image"; body: string; url?: string }[] = [];
  const saved: { kind: string; body: string }[] = [];
  const repo: BotRepo = {
    resolve: vi.fn(async () => ({
      restaurant: { id: "rest-1", name: "Fonda Doña Mary", waPhoneNumberId: "PNID1" },
      customerId: "cust-1",
    })),
    countRecentInbound: vi.fn(async () => opts.recentInbound ?? 0),
    history: vi.fn(async () => opts.history ?? [{ role: "user" as const, text: "Hola" }]),
    isLatestInbound: vi.fn(async () => opts.latest ?? true),
    recentOrders: vi.fn(async () => []),
    isPaused: vi.fn(async () => opts.paused ?? false),
    menuSentSince: vi.fn(async () => false),
    claimTurn: vi.fn(async () => true),
    releaseTurn: vi.fn(async () => {}),
    saveOutbound: vi.fn(async (p) => {
      saved.push({ kind: p.kind, body: p.body });
    }),
  };
  let n = 0;
  const deps = {
    repo,
    currentMenu: vi.fn<BotDeps["currentMenu"]>(async () => (opts.menu === undefined ? menu : opts.menu)),
    reconcileExpired: vi.fn<BotDeps["reconcileExpired"]>(async () => 0),
    runAgent: vi.fn<BotDeps["runAgent"]>(async () => ({ reply: "¡Hola! ¿Qué te sirvo hoy?", messages: [] })),
    wa: {
      sendText: vi.fn<BotDeps["wa"]["sendText"]>(async (_pn, _to, body) => {
        sent.push({ kind: "text", body });
        return { waMessageId: `wamid.OUT${++n}` };
      }),
      sendImage: vi.fn<BotDeps["wa"]["sendImage"]>(async (_pn, _to, url, caption) => {
        sent.push({ kind: "image", body: caption ?? "", url });
        return { waMessageId: `wamid.OUT${++n}` };
      }),
    },
    resendQr: vi.fn<NonNullable<BotDeps["resendQr"]>>(async () => ({ status: "no_order" })),
    demo: false,
    now: () => new Date("2026-12-05T19:00:00Z"),
    debounceMs: opts.debounceMs ?? 0,
    retryMs: 0,
  } satisfies BotDeps;
  return { handle: createInboundHandler(deps), deps, repo, sent, saved };
}

describe("handleInbound", () => {
  it("asks for text when the message is audio, without calling the model", async () => {
    const s = setup();
    await s.handle(msg({ kind: "audio", text: null }));
    expect(s.sent).toEqual([
      { kind: "text", body: "Por ahora solo puedo leer mensajes de texto. Escríbeme tu pedido y con gusto lo tomo." },
    ]);
    expect(s.deps.runAgent).not.toHaveBeenCalled();
    expect(s.saved).toHaveLength(1);
  });

  it("says the menu is not ready when none is published, without calling the model", async () => {
    const s = setup({ menu: null });
    await s.handle(msg());
    expect(s.sent).toEqual([
      { kind: "text", body: "Hola, el menú de hoy todavía no está listo. Escríbenos en un ratito." },
    ]);
    expect(s.deps.runAgent).not.toHaveBeenCalled();
  });

  it("greets a new conversation with the menu image, then the answer", async () => {
    const s = setup();
    await s.handle(msg());
    expect(s.sent).toEqual([
      { kind: "image", body: "Este es el menú de hoy en Fonda Doña Mary", url: menu.imageUrl },
      { kind: "text", body: "¡Hola! ¿Qué te sirvo hoy?" },
    ]);
    expect(s.saved.map((m) => m.kind)).toEqual(["image", "text"]);
    expect(s.repo.countRecentInbound).toHaveBeenCalledWith(
      "cust-1",
      new Date("2026-12-05T13:00:00Z"),
      "wamid.IN1",
    );
    expect(s.deps.runAgent).toHaveBeenCalledWith(
      expect.objectContaining({
        restaurant: { id: "rest-1", name: "Fonda Doña Mary", tone: null, collector: null },
        customerId: "cust-1",
        menu,
        history: [{ role: "user", text: "Hola" }],
        demo: false,
      }),
    );
    expect(s.repo.history).toHaveBeenCalledWith("cust-1", 20);
  });

  it("does not resend the menu image in an ongoing conversation", async () => {
    const s = setup({ recentInbound: 1 });
    await s.handle(msg());
    expect(s.sent.map((m) => m.kind)).toEqual(["text"]);
  });

  it("skips the image when the menu has none", async () => {
    const s = setup({ menu: { ...menu, imageUrl: null } });
    await s.handle(msg());
    expect(s.sent.map((m) => m.kind)).toEqual(["text"]);
  });

  it("apologises when the agent fails", async () => {
    const s = setup({ recentInbound: 1 });
    s.deps.runAgent.mockRejectedValueOnce(new Error("llm down"));
    await s.handle(msg());
    expect(s.sent).toEqual([
      { kind: "text", body: "Tuve un problema para tomar tu pedido. ¿Me lo repites, por favor?" },
    ]);
  });

  it("reconciles expired charges first, and carries on if that fails", async () => {
    const s = setup({ recentInbound: 1 });
    s.deps.reconcileExpired.mockRejectedValueOnce(new Error("pey down"));
    await s.handle(msg());
    expect(s.deps.reconcileExpired).toHaveBeenCalledWith("rest-1");
    expect(s.sent).toHaveLength(1);
  });

  it("still answers when the menu image cannot be sent", async () => {
    const s = setup();
    s.deps.wa.sendImage.mockRejectedValueOnce(new Error("meta 400"));
    await s.handle(msg());
    expect(s.sent).toEqual([{ kind: "text", body: "¡Hola! ¿Qué te sirvo hoy?" }]);
  });

  it("stays quiet while the owner has the conversation", async () => {
    const s = setup({ paused: true });
    await s.handle(msg());
    expect(s.deps.runAgent).not.toHaveBeenCalled();
    expect(s.sent).toEqual([]);
    expect(s.deps.reconcileExpired).not.toHaveBeenCalled();
  });

  it("does nothing for a number that is not a restaurant", async () => {
    const s = setup();
    vi.mocked(s.repo.resolve).mockResolvedValueOnce(null);
    await s.handle(msg());
    expect(s.sent).toEqual([]);
  });

  it("does not send the menu again when this chat already got the image", async () => {
    const s = setup();
    vi.mocked(s.repo.menuSentSince).mockResolvedValue(true);
    await s.handle(msg());
    expect(s.sent.map((m) => m.kind)).toEqual(["text"]);
    expect(s.deps.wa.sendImage).not.toHaveBeenCalled();
  });

  it("still tells the customer about a charge when they wrote again meanwhile", async () => {
    const s = setup({ recentInbound: 1 });
    s.deps.runAgent.mockImplementationOnce(async () => {
      vi.mocked(s.repo.isLatestInbound).mockResolvedValue(false);
      return { reply: "Te llegó el cobro a la app de tu banco.", messages: [] };
    });
    await s.handle(msg());
    expect(s.sent).toEqual([{ kind: "text", body: "Te llegó el cobro a la app de tu banco." }]);
  });

  it("does not send a QR on its own when the customer wrote again meanwhile", async () => {
    const s = setup({ recentInbound: 1 });
    s.deps.runAgent.mockImplementationOnce(async () => {
      vi.mocked(s.repo.isLatestInbound).mockResolvedValue(false);
      return { reply: "Te llegó el cobro.", messages: [] };
    });
    await s.handle(msg({ text: "sí, o mejor con qr" }));
    expect(s.deps.resendQr).not.toHaveBeenCalled();
  });

  it("lets only a newer text take over a written order, and any message take over an audio", async () => {
    const s = setup({ recentInbound: 1 });
    await s.handle(msg());
    expect(vi.mocked(s.repo.isLatestInbound).mock.calls.every(([, , onlyText]) => onlyText)).toBe(true);
    vi.mocked(s.repo.isLatestInbound).mockClear();
    await s.handle(msg({ kind: "audio", text: null }));
    expect(vi.mocked(s.repo.isLatestInbound).mock.calls.every(([, , onlyText]) => !onlyText)).toBe(true);
  });

  it("answers anyway when another run never lets go of the customer", async () => {
    const s = setup({ recentInbound: 1 });
    vi.mocked(s.repo.claimTurn).mockResolvedValue(false);
    await s.handle(msg());
    expect(s.sent).toHaveLength(1);
  });

  it("answers a burst once and sends the menu a single time", async () => {
    let latest = "wamid.A";
    const s = setup({ debounceMs: 40 });
    vi.mocked(s.repo.isLatestInbound).mockImplementation(async (_customer, waMessageId) => waMessageId === latest);
    vi.mocked(s.repo.menuSentSince).mockImplementation(async () => s.saved.some((m) => m.kind === "image"));
    const first = s.handle(msg({ waMessageId: "wamid.A", text: "hola" }));
    await new Promise((resolve) => setTimeout(resolve, 15));
    latest = "wamid.B";
    const second = s.handle(msg({ waMessageId: "wamid.B", text: "qué traes hoy" }));
    await Promise.all([first, second]);
    expect(s.sent.filter((m) => m.kind === "image")).toHaveLength(1);
    expect(s.sent.filter((m) => m.kind === "text")).toHaveLength(1);
    expect(s.deps.runAgent).toHaveBeenCalledTimes(1);
  });

  it("leaves the answer to the newest message when the customer sent two in a row", async () => {
    const s = setup({ latest: false, recentInbound: 1 });
    await s.handle(msg());
    expect(s.deps.runAgent).not.toHaveBeenCalled();
    expect(s.sent).toEqual([]);
  });

  it("tells the agent when a newer message or the owner got ahead of it", async () => {
    const s = setup({ recentInbound: 1 });
    await s.handle(msg());
    const superseded = s.deps.runAgent.mock.calls[0][0].superseded!;
    expect(await superseded()).toBe(false);
    vi.mocked(s.repo.isLatestInbound).mockResolvedValueOnce(false);
    expect(await superseded()).toBe(true);
    vi.mocked(s.repo.isPaused).mockResolvedValueOnce(true);
    expect(await superseded()).toBe(true);

    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(s.repo.isPaused).mockRejectedValueOnce(new Error("db down"));
    expect(await superseded()).toBe(false);
    error.mockRestore();
  });

  it("says nothing when the answer was superseded", async () => {
    const s = setup({ recentInbound: 1 });
    s.deps.runAgent.mockRejectedValueOnce(new SupersededError());
    await s.handle(msg());
    expect(s.sent).toEqual([]);
  });

  it("does not apologise for a failed answer the customer is no longer waiting for", async () => {
    const s = setup({ recentInbound: 1 });
    s.deps.runAgent.mockImplementationOnce(async () => {
      vi.mocked(s.repo.isLatestInbound).mockResolvedValue(false);
      throw new Error("llm down");
    });
    await s.handle(msg());
    expect(s.sent).toEqual([]);
  });

  it("never hands the model a conversation that ends with its own message", async () => {
    const s = setup({
      recentInbound: 1,
      history: [
        { role: "user", text: "Hola" },
        { role: "user", text: "Quiero una torta" },
        { role: "assistant", text: "¡Hola! ¿Qué te sirvo hoy?" },
      ],
    });
    await s.handle(msg({ waMessageId: "wamid.IN2", text: "Quiero una torta" }));
    expect(s.deps.runAgent.mock.calls[0][0].history).toEqual([
      { role: "user", text: "Hola" },
      { role: "user", text: "Quiero una torta" },
    ]);
  });

  it.each([
    ["no draft yet", "¿aceptan qr?", "Sí, puedes pagar con un código QR de CoDi."],
    ["an unconfirmed draft", "una torta, pago con qr", "Es una torta para llevar, $60.00. ¿Lo confirmas?"],
  ])("leaves the model's answer alone with %s", async (_, text, reply) => {
    const s = setup({ recentInbound: 1 });
    s.deps.runAgent.mockResolvedValueOnce({ reply, messages: [] });
    await s.handle(msg({ text }));
    expect(s.sent).toEqual([{ kind: "text", body: reply }]);
  });

  it("leaves the model's answer alone when send_qr had nothing to charge", async () => {
    const s = setup({ recentInbound: 1 });
    const output = { type: "json" as const, value: { status: "no_order" } };
    s.deps.runAgent.mockResolvedValueOnce({
      reply: "Claro, ¿qué te preparo?",
      messages: [{ role: "tool", content: [{ type: "tool-result", toolCallId: "tu_1", toolName: "send_qr", output }] }],
    });
    await s.handle(msg({ text: "¿puedo pagar con qr?" }));
    expect(s.sent.at(-1)?.body).toBe("Claro, ¿qué te preparo?");
  });

  it("does not claim a QR that nobody sent, nor remember that claim", async () => {
    const s = setup({ recentInbound: 1 });
    s.deps.runAgent.mockResolvedValueOnce({
      reply: "Listo, te mandé el código QR.",
      messages: [{ role: "assistant", content: "Listo, te mandé el código QR." }],
    });
    await s.handle(msg({ text: "con qr" }));
    expect(s.sent.at(-1)?.body).toContain("No pude mandar la imagen");
    expect(s.repo.saveOutbound).toHaveBeenCalledWith(expect.objectContaining({ modelMessages: undefined }));
  });

  it("sends the QR when the customer asks and the model only claims it did", async () => {
    const requestQr = vi.fn(async () => ({ status: "sent" }));
    const s = setup({ recentInbound: 1 });
    s.deps.resendQr = requestQr;
    s.deps.runAgent.mockResolvedValueOnce({
      reply: "Listo, te mandé el código QR de CoDi aquí en el chat para que pagues tu horchata.",
      messages: [],
    });
    await s.handle(msg({ text: "me mandas mejor qr porfa" }));
    expect(requestQr).toHaveBeenCalledWith({ restaurantId: "rest-1", customerId: "cust-1" });
    expect(s.sent.at(-1)?.body).toBe(
      "Ahí va la imagen del código QR. Ábrela y escanéala con la app de tu banco, opción CoDi.",
    );
  });

  it("does not send a second QR when the model already got one out", async () => {
    const requestQr = vi.fn(async () => ({ status: "sent" }));
    const s = setup({ recentInbound: 1 });
    s.deps.resendQr = requestQr;
    const sent: ModelMessage = {
      role: "tool",
      content: [
        {
          type: "tool-result",
          toolCallId: "tu_send_qr",
          toolName: "send_qr",
          output: { type: "json", value: { status: "sent", orderNumber: 53 } },
        },
      ],
    };
    s.deps.runAgent.mockResolvedValueOnce({ reply: "Listo, ahí va el QR.", messages: [sent] });
    await s.handle(msg({ text: "mandame el qr" }));
    expect(requestQr).not.toHaveBeenCalled();
    expect(s.sent.at(-1)?.body).toBe(
      "Ahí va la imagen del código QR. Ábrela y escanéala con la app de tu banco, opción CoDi.",
    );
  });

  it("sends another QR when the customer says the image never arrived", async () => {
    const requestQr = vi.fn(async () => ({ status: "sent", orderNumber: 54 }));
    const s = setup({ recentInbound: 1 });
    s.deps.resendQr = requestQr;
    const sent: ModelMessage = {
      role: "tool",
      content: [
        {
          type: "tool-result",
          toolCallId: "tu_send_qr",
          toolName: "send_qr",
          output: { type: "json", value: { status: "sent", orderNumber: 54 } },
        },
      ],
    };
    s.deps.runAgent.mockResolvedValueOnce({
      reply: "El sistema indica que se envió, revisa si WhatsApp descargó la imagen.",
      messages: [sent],
    });
    await s.handle(msg({ text: "no hay qr" }));
    expect(requestQr).toHaveBeenCalledOnce();
    expect(s.sent.at(-1)?.body).toContain("Ahí va la imagen del código QR");
  });

  it("does not pretend the QR went out when the send failed", async () => {
    const requestQr = vi.fn(async () => ({ status: "send_error" }));
    const s = setup({ recentInbound: 1 });
    s.deps.resendQr = requestQr;
    s.deps.runAgent.mockResolvedValueOnce({
      reply: "Listo, te mandé el código QR aquí en el chat.",
      messages: [],
    });
    await s.handle(msg({ text: "mejor el qr" }));
    expect(s.sent.at(-1)?.body).toBe("No pude mandar la imagen del código QR. Escríbeme QR y lo intento otra vez.");
  });

  it("tells the diner to pay at the counter when CoDi is off", async () => {
    const requestQr = vi.fn(async () => ({ status: "codi_unavailable" }));
    const s = setup({ recentInbound: 1 });
    s.deps.resendQr = requestQr;
    s.deps.runAgent.mockResolvedValueOnce({
      reply: "Listo, te mandé el código QR.",
      messages: [],
    });
    await s.handle(msg({ text: "mandame el qr" }));
    expect(requestQr).toHaveBeenCalledOnce();
    expect(s.sent.at(-1)?.body).toContain("se paga en la caja");
  });
});
