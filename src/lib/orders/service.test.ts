import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MOCK_QR_PNG_BASE64, PeyError } from "@/lib/pey/client";
import { businessDay } from "@/lib/domain/time";
import { memoryOrdersRepo } from "./memory-repo";
import { createOrdersService, type OrdersDeps } from "./service";

const R = "rest-1";
const chilaquiles = "dish-chilaquiles";
const torta = "dish-torta";
const agua = "dish-agua";
const ids = { restaurantId: R, customerId: "cust-ana" };
const otherIds = { restaurantId: R, customerId: "cust-beto" };
const foreignIds = { restaurantId: R, customerId: "cust-foreign" };

function setup(opts: { demoChargeCents?: number } = {}) {
  let now = new Date("2026-12-05T19:00:00Z");
  const store = memoryOrdersRepo({
    restaurants: [{ id: R, name: "Fonda Doña Mary", waPhoneNumberId: "PNID1", bankAccountId: null }],
    customers: [
      { id: "cust-ana", waId: "5215512345678", phone10: "5512345678" },
      { id: "cust-beto", waId: "5215587654321", phone10: "5587654321" },
      { id: "cust-foreign", waId: "14155550100", phone10: null },
    ],
    menus: [
      {
        restaurantId: R,
        businessDay: businessDay(now),
        menuId: "menu-1",
        dishes: [
          { id: chilaquiles, name: "Chilaquiles verdes", priceCents: 8500, available: true },
          { id: torta, name: "Torta de milanesa", priceCents: 6000, available: true },
          { id: agua, name: "Agua de jamaica", priceCents: 2500, available: false },
        ],
      },
    ],
  });
  let tx = 0;
  const pey = {
    createPush: vi.fn<OrdersDeps["pey"]["createPush"]>(async () => ({ transactionId: `TX${++tx}`, codiId: "1" })),
    createQr: vi.fn<OrdersDeps["pey"]["createQr"]>(async () => ({
      qrId: `QR${++tx}`,
      qrImageBase64: MOCK_QR_PNG_BASE64,
      qrString: "{}",
    })),
    getTransaction: vi.fn<OrdersDeps["pey"]["getTransaction"]>(async () => ({
      status: "PENDING",
      amountCents: 0,
    })),
  };
  let wamid = 0;
  const wa = {
    sendText: vi.fn<OrdersDeps["wa"]["sendText"]>(async () => ({ waMessageId: `wamid.${++wamid}` })),
    sendImageBytes: vi.fn<OrdersDeps["wa"]["sendImageBytes"]>(async () => ({ waMessageId: `wamid.${++wamid}` })),
  };
  const service = createOrdersService({
    repo: store.repo,
    pey,
    wa,
    demoChargeCents: opts.demoChargeCents,
    now: () => now,
  });
  return {
    ...service,
    store,
    pey,
    wa,
    advance: (seconds: number) => {
      now = new Date(now.getTime() + seconds * 1000);
    },
  };
}

type Ctx = ReturnType<typeof setup>;

const fullOrder = (s: Ctx, who = ids) =>
  s.setDraft({
    ...who,
    items: [
      { dishId: chilaquiles, qty: 3 },
      { dishId: torta, qty: 2 },
    ],
    service: "mesa",
    tableLabel: "4",
  });

describe("setDraft", () => {
  let s: Ctx;
  beforeEach(() => {
    s = setup();
  });

  it("prices the order on the server", async () => {
    const r = await fullOrder(s);
    expect(r).toMatchObject({ ok: true, totalCents: 37500, missing: [] });
    if (!r.ok) throw new Error("unreachable");
    expect(r.lines).toEqual([
      { name: "Chilaquiles verdes", qty: 3, subtotalCents: 25500, notes: null },
      { name: "Torta de milanesa", qty: 2, subtotalCents: 12000, notes: null },
    ]);
    expect(s.store.orders).toHaveLength(1);
    expect(s.store.orders[0]).toMatchObject({ status: "draft", service: "mesa", tableLabel: "4", totalCents: 37500 });
  });

  it("rejects sold out dishes, bad quantities and dishes not on today's menu", async () => {
    expect(await s.setDraft({ ...ids, items: [{ dishId: agua, qty: 1 }] })).toMatchObject({
      ok: false,
      errors: [{ dishId: agua, reason: "sold_out" }],
    });
    expect(await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 0 }] })).toMatchObject({
      ok: false,
      errors: [{ reason: "bad_qty" }],
    });
    expect(await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 51 }] })).toMatchObject({
      ok: false,
      errors: [{ reason: "bad_qty" }],
    });
    expect(await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1.5 }] })).toMatchObject({
      ok: false,
      errors: [{ reason: "bad_qty" }],
    });
    expect(await s.setDraft({ ...ids, items: [{ dishId: randomUUID(), qty: 1 }] })).toMatchObject({
      ok: false,
      errors: [{ reason: "not_on_menu" }],
    });
    expect(s.store.orders).toHaveLength(0);
  });

  it("says what is still missing", async () => {
    const noService = await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1 }] });
    expect(noService).toMatchObject({ ok: true, missing: ["service"] });
    const noTable = await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1 }], service: "mesa" });
    expect(noTable).toMatchObject({ ok: true, missing: ["table"] });
    const toGo = await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1 }], service: "llevar" });
    expect(toGo).toMatchObject({ ok: true, missing: [] });
  });

  it("replaces the lines of the same draft and keeps what was already answered", async () => {
    await fullOrder(s);
    const r = await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1, notes: "  sin   cebolla  " }] });
    expect(r).toMatchObject({
      ok: true,
      totalCents: 6000,
      missing: [],
      lines: [{ name: "Torta de milanesa", qty: 1, notes: "sin cebolla" }],
    });
    expect(s.store.orders).toHaveLength(1);
    expect(s.store.orders[0]).toMatchObject({ service: "mesa", tableLabel: "4" });
    expect(s.store.lines.get(s.store.orders[0].id)).toEqual([
      { dishId: torta, name: "Torta de milanesa", unitPriceCents: 6000, qty: 1, notes: "sin cebolla" },
    ]);
  });

  it("drops a blank note and keeps a real one on the tool result", async () => {
    const r = await s.setDraft({
      ...ids,
      items: [
        { dishId: torta, qty: 1, notes: "   " },
        { dishId: chilaquiles, qty: 1, notes: "sin crema" },
      ],
      service: "llevar",
    });
    expect(r).toMatchObject({
      ok: true,
      lines: [
        { name: "Torta de milanesa", notes: null },
        { name: "Chilaquiles verdes", notes: "sin crema" },
      ],
    });
  });

  it("refuses a table number the fonda does not have and does not keep it", async () => {
    s.store.restaurants[0].tableCount = 6;
    const bad = await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1 }], service: "mesa", tableLabel: "9" });
    expect(bad).toMatchObject({ ok: true, missing: ["table"], tableError: "out_of_range", tableCount: 6 });
    expect(s.store.orders[0].tableLabel).toBeNull();

    const word = await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1 }], service: "mesa", tableLabel: "ventana" });
    expect(word).toMatchObject({ ok: true, missing: ["table"], tableError: "not_a_number" });

    const ok = await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1 }], service: "mesa", tableLabel: "04" });
    expect(ok).toMatchObject({ ok: true, missing: [], tableCount: 6 });
    expect(s.store.orders[0].tableLabel).toBe("4");
    expect(ok).not.toHaveProperty("tableError");
  });

  it("opens a mesa tab the kitchen can see, and keeps adding to the same ticket", async () => {
    const opened = await s.setDraft({
      ...ids,
      items: [{ dishId: torta, qty: 1 }],
      service: "mesa",
      tableLabel: "4",
      tab: true,
    });
    expect(opened).toMatchObject({ ok: true, onAccount: true, missing: [], totalCents: 6000 });
    expect(s.store.orders).toHaveLength(1);
    expect(s.store.orders[0]).toMatchObject({ status: "on_account", tab: true, tableLabel: "4" });

    const more = await s.setDraft({
      ...ids,
      items: [
        { dishId: torta, qty: 1 },
        { dishId: chilaquiles, qty: 1 },
      ],
      tab: true,
    });
    expect(more).toMatchObject({ ok: true, onAccount: true, totalCents: 14500 });
    expect(s.store.orders).toHaveLength(1);
    expect(s.store.orders[0].status).toBe("on_account");
  });

  it("does not open a tab for para llevar", async () => {
    const r = await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1 }], service: "llevar", tab: true });
    expect(r).toMatchObject({ ok: true, onAccount: false });
    expect(s.store.orders[0]).toMatchObject({ status: "draft", tab: false, service: "llevar" });
  });

  it("drops the table when the order becomes to go", async () => {
    await fullOrder(s);
    await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1 }], service: "llevar" });
    expect(s.store.orders[0]).toMatchObject({ service: "llevar", tableLabel: null });
  });
});

describe("confirmAndCharge", () => {
  it("sends one CoDi request for the server total and refuses to charge twice", async () => {
    const s = setup();
    await fullOrder(s);
    expect(await s.confirmAndCharge(ids)).toEqual({ status: "charged", orderNumber: 1, chargedCents: 37500 });
    expect(s.pey.createPush).toHaveBeenCalledWith(
      expect.objectContaining({
        amountCents: 37500,
        phone10: "5512345678",
        concept: "Pa llevar 1 Fonda Dona Mary",
        numRef: "1",
        metadata: { orderId: s.store.orders[0].id, restaurantId: R },
      }),
    );
    expect(s.store.orders[0].status).toBe("awaiting_payment");
    expect(s.store.charges).toHaveLength(1);
    expect(s.store.charges[0]).toMatchObject({ kind: "pn", transactionId: "TX1", amountCents: 37500, status: "pending" });
    expect(s.store.charges[0].expiresAt.toISOString()).toBe("2026-12-05T19:06:00.000Z");

    expect(await s.confirmAndCharge(ids)).toEqual({ status: "already_pending", orderNumber: 1 });
    expect(s.pey.createPush).toHaveBeenCalledTimes(1);
  });

  it("charges the demo amount in demo mode and labels the concept", async () => {
    const s = setup({ demoChargeCents: 1 });
    await fullOrder(s);
    expect(await s.confirmAndCharge(ids)).toMatchObject({ status: "charged", chargedCents: 1 });
    const call = s.pey.createPush.mock.calls[0][0];
    expect(call.amountCents).toBe(1);
    expect(call.concept.startsWith("DEMO")).toBe(true);
    expect(s.store.charges[0].amountCents).toBe(1);
    expect(s.store.orders[0].totalCents).toBe(37500);
  });

  it("needs a draft, and a complete one", async () => {
    const s = setup();
    expect(await s.confirmAndCharge(ids)).toEqual({ status: "no_draft" });
    await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1 }], service: "mesa" });
    expect(await s.confirmAndCharge(ids)).toEqual({ status: "incomplete", missing: ["table"] });
    await s.setDraft({ ...ids, items: [], service: "llevar" });
    expect(await s.confirmAndCharge(ids)).toEqual({ status: "incomplete", missing: ["items"] });
    expect(s.pey.createPush).not.toHaveBeenCalled();
  });

  it("cannot push to a phone that is not Mexican", async () => {
    const s = setup();
    await fullOrder(s, foreignIds);
    expect(await s.confirmAndCharge(foreignIds)).toEqual({ status: "no_mexican_phone" });
    expect(s.pey.createPush).not.toHaveBeenCalled();
    expect(s.store.orders[0].status).toBe("draft");
  });

  it("returns the order to draft when pey rejects the charge", async () => {
    const s = setup();
    await fullOrder(s, otherIds);
    s.pey.createPush.mockRejectedValueOnce(new PeyError(400, "INVALID_PARAMETER", "phoneNumber must be a 10-digit string"));
    expect(await s.confirmAndCharge(otherIds)).toEqual({ status: "pey_error", type: "INVALID_PARAMETER" });
    expect(s.store.orders[0].status).toBe("draft");
    expect(s.store.charges).toHaveLength(0);
    expect(await s.confirmAndCharge(otherIds)).toMatchObject({ status: "charged" });
  });

  it("lets the customer be charged again after the first request expired", async () => {
    const s = setup();
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    s.advance(361);
    await fullOrder(s);
    expect(await s.confirmAndCharge(ids)).toMatchObject({ status: "charged", orderNumber: 2 });
    expect(s.store.orders.map((o) => o.status)).toEqual(["expired", "awaiting_payment"]);
  });
});

describe("requestQr", () => {
  it("sends a QR for the order that is waiting for payment", async () => {
    const s = setup();
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    expect(await s.requestQr(ids)).toEqual({ status: "sent", orderNumber: 1 });
    expect(s.pey.createQr).toHaveBeenCalledWith(expect.objectContaining({ amountCents: 37500, numRef: "1" }));
    const qrCharge = s.store.charges.find((c) => c.kind === "qr")!;
    expect(qrCharge).toMatchObject({ qrId: "QR2", status: "pending", amountCents: 37500 });
    expect(s.wa.sendImageBytes).toHaveBeenCalledWith(
      "PNID1",
      "5215512345678",
      Buffer.from(MOCK_QR_PNG_BASE64, "base64"),
      expect.stringContaining("$375.00"),
    );
    expect(s.store.outbound.at(-1)).toMatchObject({ kind: "image" });
  });

  it("does not tell WhatsApp to send a QR that is not a PNG", async () => {
    const s = setup();
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    s.pey.createQr.mockResolvedValueOnce({ qrId: "QRbad", qrImageBase64: "aGVsbG8=", qrString: "{}" });
    expect(await s.requestQr(ids)).toEqual({ status: "pey_error", type: "NO_QR_IMAGE" });
    expect(s.wa.sendImageBytes).not.toHaveBeenCalled();
  });

  it("works straight from a complete draft, which is how foreign numbers pay", async () => {
    const s = setup();
    await fullOrder(s, foreignIds);
    expect(await s.requestQr(foreignIds)).toEqual({ status: "sent", orderNumber: 1 });
    expect(s.store.orders[0].status).toBe("awaiting_payment");
  });

  it("has nothing to charge without an order", async () => {
    const s = setup();
    expect(await s.requestQr(ids)).toEqual({ status: "no_order" });
    await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1 }] });
    expect(await s.requestQr(ids)).toEqual({ status: "no_order" });
  });

  it("reports pey errors and leaves a draft as it was", async () => {
    const s = setup();
    await fullOrder(s, foreignIds);
    s.pey.createQr.mockRejectedValueOnce(new PeyError(400, "INVALID_STATE", "API key does not have CoDi enabled"));
    expect(await s.requestQr(foreignIds)).toEqual({ status: "pey_error", type: "INVALID_STATE" });
    expect(s.store.orders[0].status).toBe("draft");
  });
});

describe("markPaid", () => {
  it("marks charge and order paid and confirms to the customer once", async () => {
    const s = setup({ demoChargeCents: 1 });
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    const chargeId = s.store.charges[0].id;
    await s.markPaid(chargeId);
    await s.markPaid(chargeId);
    expect(s.store.charges[0].status).toBe("paid");
    expect(s.store.orders[0].status).toBe("paid");
    expect(s.wa.sendText).toHaveBeenCalledTimes(1);
    expect(s.wa.sendText).toHaveBeenCalledWith(
      "PNID1",
      "5215512345678",
      "✅ Pago recibido por $0.01 (cobro de demostración; tu pedido es de $375.00). Tu pedido #1 ya está en preparación.",
    );
    expect(s.store.outbound).toHaveLength(1);
  });

  it("charges an open tab once, and puts it back on the board if the charge expires", async () => {
    const s = setup();
    await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 2 }], service: "mesa", tableLabel: "4", tab: true });
    expect(await s.confirmAndCharge(ids)).toEqual({ status: "charged", orderNumber: 1, chargedCents: 12000 });
    expect(s.store.orders[0]).toMatchObject({ status: "awaiting_payment", tab: true });
    expect(s.pey.createPush).toHaveBeenCalledTimes(1);

    s.advance(361);
    expect(await s.reconcileExpired(R)).toBe(1);
    expect(s.store.orders[0].status).toBe("on_account");
    expect(await s.confirmAndCharge(ids)).toMatchObject({ status: "charged", orderNumber: 1 });
    expect(s.pey.createPush).toHaveBeenCalledTimes(2);
  });

  it("repeats dish notes when it confirms the payment", async () => {
    const s = setup();
    await s.setDraft({ ...ids, items: [{ dishId: torta, qty: 1, notes: "sin cebolla" }], service: "llevar" });
    await s.confirmAndCharge(ids);
    await s.markPaid(s.store.charges[0].id);
    expect(s.wa.sendText).toHaveBeenCalledWith(
      "PNID1",
      "5215512345678",
      "✅ Pago recibido por $60.00. Tu pedido #1 ya está en preparación. Indicaciones: 1 Torta de milanesa: sin cebolla.",
    );
  });

  it("keeps the payment even if WhatsApp fails to deliver the confirmation", async () => {
    const s = setup();
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    s.wa.sendText.mockRejectedValueOnce(new Error("meta down"));
    await expect(s.markPaid(s.store.charges[0].id)).resolves.toBe("paid");
    expect(s.store.orders[0].status).toBe("paid");
  });

  it("fails loudly for a charge that does not exist", async () => {
    const s = setup();
    await expect(s.markPaid("nope")).rejects.toThrow();
  });
});

describe("reconcileExpired", () => {
  it("expires charges nobody paid", async () => {
    const s = setup();
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    expect(await s.reconcileExpired(R)).toBe(0);
    s.advance(361);
    expect(await s.reconcileExpired(R)).toBe(1);
    expect(s.pey.getTransaction).toHaveBeenCalledWith("TX1");
    expect(s.store.charges[0].status).toBe("expired");
    expect(s.store.orders[0].status).toBe("expired");
  });

  it("credits a payment whose webhook never arrived", async () => {
    const s = setup();
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    s.advance(361);
    s.pey.getTransaction.mockResolvedValueOnce({ status: "PAID", amountCents: 37500 });
    expect(await s.reconcileExpired(R)).toBe(0);
    expect(s.store.orders[0].status).toBe("paid");
    expect(s.wa.sendText).toHaveBeenCalledTimes(1);
  });

  it("keeps the order alive while another charge can still be paid", async () => {
    const s = setup();
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    s.advance(200);
    await s.requestQr(ids);
    s.advance(200);
    expect(await s.reconcileExpired(R)).toBe(1);
    expect(s.store.orders[0].status).toBe("awaiting_payment");
    s.advance(200);
    expect(await s.reconcileExpired(R)).toBe(1);
    expect(s.store.orders[0].status).toBe("expired");
  });

  it("leaves a charge alone when pey cannot be asked", async () => {
    const s = setup();
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    s.advance(361);
    s.pey.getTransaction.mockRejectedValueOnce(new PeyError(503, "UNKNOWN", "down"));
    expect(await s.reconcileExpired(R)).toBe(0);
    expect(s.store.charges[0].status).toBe("pending");
  });
});

describe("final review fixes", () => {
  it("leaves the charge unpaid when the order could not be marked, so pey's retry still applies", async () => {
    const s = setup();
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    const chargeId = s.store.charges[0].id;
    const moveOrder = s.store.repo.moveOrder;
    s.store.repo.moveOrder = vi.fn(async () => {
      throw new Error("db down");
    });
    await expect(s.markPaid(chargeId)).rejects.toThrow("db down");
    expect(s.store.charges[0].status).toBe("pending");

    s.store.repo.moveOrder = moveOrder;
    expect(await s.markPaid(chargeId)).toBe("paid");
    expect(s.store.orders[0].status).toBe("paid");
    expect(s.store.charges[0].status).toBe("paid");
    expect(s.wa.sendText).toHaveBeenCalledTimes(1);
  });

  it("reports a second payment of an order that was already paid through another charge", async () => {
    const s = setup();
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    await s.requestQr(ids);
    expect(await s.markPaid(s.store.charges[0].id)).toBe("paid");
    expect(await s.markPaid(s.store.charges[1].id)).toBe("already_paid");
    expect(s.store.charges[1].status).toBe("paid");
    expect(s.wa.sendText).toHaveBeenCalledTimes(1);
  });

  it("frees a customer whose order was left waiting for payment without any charge", async () => {
    const s = setup();
    await fullOrder(s);
    s.store.orders[0].status = "awaiting_payment";
    await s.reconcileExpired(R);
    expect(s.store.orders[0].status).toBe("expired");
    await fullOrder(s);
    expect(await s.confirmAndCharge(ids)).toMatchObject({ status: "charged" });
  });

  it("gives up on a charge pey cannot report on an hour after it expired", async () => {
    const s = setup();
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    s.pey.getTransaction.mockRejectedValue(new PeyError(404, "NOT_FOUND", "no existe"));
    s.advance(361);
    expect(await s.reconcileExpired(R)).toBe(0);
    s.advance(3600);
    expect(await s.reconcileExpired(R)).toBe(1);
    expect(s.store.charges[0].status).toBe("expired");
    expect(s.store.orders[0].status).toBe("expired");
  });

  it("does not charge a draft whose dish sold out or changed price after it was quoted", async () => {
    const s = setup();
    await fullOrder(s);
    const dishes = (await s.store.repo.currentMenu(R, businessDay(new Date("2026-12-05T19:00:00Z"))))!.dishes;
    dishes.find((d) => d.id === torta)!.available = false;
    expect(await s.confirmAndCharge(ids)).toEqual({ status: "stale" });
    expect(await s.requestQr(ids)).toEqual({ status: "stale" });
    expect(s.pey.createPush).not.toHaveBeenCalled();
    expect(s.pey.createQr).not.toHaveBeenCalled();
    expect(s.store.orders[0].status).toBe("draft");

    dishes.find((d) => d.id === torta)!.available = true;
    dishes.find((d) => d.id === chilaquiles)!.priceCents = 9000;
    expect(await s.confirmAndCharge(ids)).toEqual({ status: "stale" });
  });

  it("does not charge yesterday's draft against today's menu", async () => {
    const s = setup();
    await fullOrder(s);
    s.advance(24 * 3600);
    expect(await s.confirmAndCharge(ids)).toEqual({ status: "stale" });
    expect(s.pey.createPush).not.toHaveBeenCalled();
  });

  it("tells the customer the amount actually charged in demo mode", async () => {
    const s = setup({ demoChargeCents: 1 });
    await fullOrder(s);
    await s.requestQr(ids);
    expect(s.wa.sendImageBytes.mock.calls[0][3]).toContain("$0.01");
    await s.markPaid(s.store.charges[0].id);
    expect(s.wa.sendText.mock.calls[0][2]).toBe(
      "✅ Pago recibido por $0.01 (cobro de demostración; tu pedido es de $375.00). Tu pedido #1 ya está en preparación.",
    );
  });
});

describe("thankForDelivery", () => {
  async function delivered(s: Ctx) {
    await fullOrder(s);
    await s.confirmAndCharge(ids);
    await s.markPaid(s.store.charges[0].id);
    await s.store.repo.moveOrder(s.store.orders[0].id, ["paid"], "delivered");
    s.wa.sendText.mockClear();
    return s.store.orders[0].id;
  }

  it("stays quiet unless the fonda turned it on", async () => {
    const s = setup();
    await s.thankForDelivery(await delivered(s));
    expect(s.wa.sendText).not.toHaveBeenCalled();
  });

  it("thanks the customer with the review link and keeps it in the chat", async () => {
    const s = setup();
    const orderId = await delivered(s);
    Object.assign(s.store.restaurants[0], { thankOnDelivery: true, googleReviewUrl: "https://g.page/r/abc/review" });
    await s.thankForDelivery(orderId);
    expect(s.wa.sendText).toHaveBeenCalledWith(
      "PNID1",
      "5215512345678",
      "🙏 ¡Gracias por tu pedido #1! Que lo disfrutes, te esperamos pronto en Fonda Doña Mary.\n\nSi te gustó, nos ayudas mucho con una reseña en Google: https://g.page/r/abc/review",
    );
    expect(s.store.outbound.at(-1)?.body).toContain("reseña en Google");
  });

  it("does nothing for an order that is not delivered", async () => {
    const s = setup();
    await fullOrder(s);
    Object.assign(s.store.restaurants[0], { thankOnDelivery: true });
    await s.thankForDelivery(s.store.orders[0].id);
    expect(s.wa.sendText).not.toHaveBeenCalled();
  });
});
