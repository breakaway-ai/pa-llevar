import { beforeEach, describe, expect, it, vi } from "vitest";
import { Webhook } from "standardwebhooks";
import {
  createPeyWebhookHandler,
  handlePeyEvent,
  verifyPeyWebhook,
  type PeyCharge,
  type PeyEvent,
  type PeyRepo,
} from "./webhook";

const SECRET = process.env.PEY_WEBHOOK_SECRET!;

function memoryRepo(charges: PeyCharge[]) {
  const events = new Map<string, { type: string; note?: string }>();
  const repo: PeyRepo = {
    async recordEvent(e) {
      if (events.has(e.webhookId)) return false;
      events.set(e.webhookId, { type: e.type });
      return true;
    },
    async forgetEvent(id) {
      events.delete(id);
    },
    async noteEvent(id, note) {
      const ev = events.get(id);
      if (ev) ev.note = note;
    },
    async findChargeByTransaction(id) {
      return charges.find((c) => c.kind === "pn" && c.transactionId === id) ?? null;
    },
    async findChargeByQr(id) {
      return charges.find((c) => c.kind === "qr" && c.qrId === id) ?? null;
    },
  };
  return { repo, events };
}

function ev(partial: Partial<PeyEvent> & { webhookId: string; type: string }): PeyEvent {
  return { raw: {}, ...partial };
}

describe("handlePeyEvent", () => {
  let charges: PeyCharge[];
  let store: ReturnType<typeof memoryRepo>;
  let markPaid: ReturnType<typeof vi.fn<(chargeId: string) => Promise<"paid" | "already_paid">>>;
  const handle = (e: PeyEvent) => handlePeyEvent(e, { markPaid, repo: store.repo });

  beforeEach(() => {
    charges = [
      { id: "c1", kind: "pn", status: "pending", amountCents: 100, transactionId: "T1", qrId: null },
      { id: "c2", kind: "pn", status: "pending", amountCents: 100, transactionId: "T2", qrId: null },
      { id: "c3", kind: "qr", status: "paid", amountCents: 100, transactionId: null, qrId: "Q1" },
      { id: "c4", kind: "qr", status: "pending", amountCents: 100, transactionId: null, qrId: "Q2" },
      { id: "c5", kind: "pn", status: "expired", amountCents: 100, transactionId: "T5", qrId: null },
    ];
    store = memoryRepo(charges);
    markPaid = vi.fn(async () => "paid" as const);
  });

  it("marks a pending push charge as paid, once", async () => {
    const event = ev({ webhookId: "w1", type: "codi.pn.payment_received", transactionId: "T1", amountCents: 100 });
    expect(await handle(event)).toBe("paid");
    expect(markPaid).toHaveBeenCalledTimes(1);
    expect(markPaid).toHaveBeenCalledWith("c1");
    expect(await handle(event)).toBe("duplicate");
    expect(markPaid).toHaveBeenCalledTimes(1);
  });

  it("matches QR payments by the QR id", async () => {
    const event = ev({
      webhookId: "w2",
      type: "codi.qr.payment_received",
      codiQrId: "Q2",
      transactionId: "TX-NEW",
      amountCents: 100,
    });
    expect(await handle(event)).toBe("paid");
    expect(markPaid).toHaveBeenCalledWith("c4");
  });

  it("flags a second payment on an already paid QR", async () => {
    const event = ev({ webhookId: "w3", type: "codi.qr.payment_received", codiQrId: "Q1", amountCents: 100 });
    expect(await handle(event)).toBe("extra_payment");
    expect(markPaid).not.toHaveBeenCalled();
    expect(store.events.get("w3")?.note).toBe("extra_payment");
  });

  it("flags a payment for an order that another charge already paid", async () => {
    markPaid.mockResolvedValueOnce("already_paid");
    const event = ev({ webhookId: "w20", type: "codi.qr.payment_received", codiQrId: "Q2", amountCents: 100 });
    expect(await handle(event)).toBe("extra_payment");
    expect(store.events.get("w20")?.note).toBe("extra_payment");
  });

  it("reports payments it cannot match to a charge", async () => {
    const event = ev({ webhookId: "w4", type: "codi.pn.payment_received", transactionId: "NOPE", amountCents: 100 });
    expect(await handle(event)).toBe("unknown_charge");
    expect(markPaid).not.toHaveBeenCalled();
    expect(store.events.get("w4")?.note).toBe("unknown_charge");
  });

  it("refuses a payment below the charged amount", async () => {
    const event = ev({ webhookId: "w5", type: "codi.pn.payment_received", transactionId: "T2", amountCents: 50 });
    expect(await handle(event)).toBe("amount_mismatch");
    expect(markPaid).not.toHaveBeenCalled();
    expect(store.events.get("w5")?.note).toBe("amount_mismatch");
  });

  it("refuses a payment event without an amount", async () => {
    const event = ev({ webhookId: "w5b", type: "codi.pn.payment_received", transactionId: "T2" });
    expect(await handle(event)).toBe("amount_mismatch");
    expect(markPaid).not.toHaveBeenCalled();
  });

  it("ignores events that are not payments", async () => {
    expect(await handle(ev({ webhookId: "w6", type: "bank.account.updated" }))).toBe("ignored");
    expect(markPaid).not.toHaveBeenCalled();
  });

  it("still credits a payment that lands after the charge expired", async () => {
    const event = ev({ webhookId: "w7", type: "codi.pn.payment_received", transactionId: "T5", amountCents: 100 });
    expect(await handle(event)).toBe("paid");
    expect(markPaid).toHaveBeenCalledWith("c5");
  });

  it("lets pey retry when marking the charge fails", async () => {
    const event = ev({ webhookId: "w8", type: "codi.pn.payment_received", transactionId: "T1", amountCents: 100 });
    markPaid.mockRejectedValueOnce(new Error("db down"));
    await expect(handle(event)).rejects.toThrow("db down");
    expect(await handle(event)).toBe("paid");
    expect(markPaid).toHaveBeenCalledTimes(2);
  });
});

function signed(payload: object, id = "msg_1") {
  const body = JSON.stringify(payload);
  const now = new Date();
  const signature = new Webhook(SECRET).sign(id, now, body);
  const headers = new Headers({
    "webhook-id": id,
    "webhook-timestamp": String(Math.floor(now.getTime() / 1000)),
    "webhook-signature": signature,
    "content-type": "application/json",
  });
  return { body, headers };
}

describe("verifyPeyWebhook", () => {
  it("parses a correctly signed push payment", () => {
    const { body, headers } = signed({
      type: "codi.pn.payment_received",
      transactionId: "T1",
      amount: 102.5,
      numRef: "7",
    });
    const event = verifyPeyWebhook(body, headers);
    expect(event).toMatchObject({
      webhookId: "msg_1",
      type: "codi.pn.payment_received",
      transactionId: "T1",
      amountCents: 10250,
    });
    expect(event.codiQrId).toBeUndefined();
  });

  it("parses the QR id of a QR payment", () => {
    const { body, headers } = signed({
      type: "codi.qr.payment_received",
      codiQrId: "Q1",
      transactionId: "T9",
      amount: 150,
    });
    expect(verifyPeyWebhook(body, headers)).toMatchObject({ codiQrId: "Q1", transactionId: "T9", amountCents: 15000 });
  });

  it("rejects a tampered body", () => {
    const { body, headers } = signed({ type: "codi.pn.payment_received", transactionId: "T1", amount: 1 });
    expect(() => verifyPeyWebhook(body.replace('"amount":1', '"amount":0.01'), headers)).toThrow();
  });

  it("rejects a request without signature headers", () => {
    expect(() => verifyPeyWebhook("{}", new Headers())).toThrow();
  });
});

describe("createPeyWebhookHandler", () => {
  const request = (body: string, headers: Headers) =>
    new Request("http://localhost/api/pey", { method: "POST", body, headers });

  it("answers 401 to an invalid signature without touching anything", async () => {
    const store = memoryRepo([]);
    const markPaid = vi.fn(async () => "paid" as const);
    const POST = createPeyWebhookHandler({ markPaid, repo: store.repo });
    const { body, headers } = signed({ type: "codi.pn.payment_received", transactionId: "T1", amount: 1 });
    headers.set("webhook-signature", "v1,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
    const res = await POST(request(body, headers));
    expect(res.status).toBe(401);
    expect(store.events.size).toBe(0);
    expect(markPaid).not.toHaveBeenCalled();
  });

  it("answers 200 and marks the charge for a valid payment", async () => {
    const store = memoryRepo([
      { id: "c1", kind: "pn", status: "pending", amountCents: 100, transactionId: "T1", qrId: null },
    ]);
    const markPaid = vi.fn(async () => "paid" as const);
    const POST = createPeyWebhookHandler({ markPaid, repo: store.repo });
    const { body, headers } = signed({ type: "codi.pn.payment_received", transactionId: "T1", amount: 1 });
    const res = await POST(request(body, headers));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ result: "paid" });
    expect(markPaid).toHaveBeenCalledWith("c1");
  });

  it("answers 200 to payments it cannot match so pey stops retrying", async () => {
    const store = memoryRepo([]);
    const POST = createPeyWebhookHandler({ markPaid: vi.fn(async () => "paid" as const), repo: store.repo });
    const { body, headers } = signed({ type: "codi.pn.payment_received", transactionId: "NOPE", amount: 1 });
    const res = await POST(request(body, headers));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ result: "unknown_charge" });
  });

  it("answers 500 when the charge could not be marked, so pey retries", async () => {
    const store = memoryRepo([
      { id: "c1", kind: "pn", status: "pending", amountCents: 100, transactionId: "T1", qrId: null },
    ]);
    const markPaid = vi.fn(async () => {
      throw new Error("db down");
    });
    const POST = createPeyWebhookHandler({ markPaid, repo: store.repo });
    const { body, headers } = signed({ type: "codi.pn.payment_received", transactionId: "T1", amount: 1 });
    const res = await POST(request(body, headers));
    expect(res.status).toBe(500);
    expect(store.events.size).toBe(0);
  });
});
