import { describe, expect, it } from "vitest";
import { createPeyWebhookHandler, type PeyCharge, type PeyRepo } from "./webhook";
import { signedPaymentRequest } from "./sign";

const SECRET = process.env.PEY_WEBHOOK_SECRET!;

function memoryRepo(charges: PeyCharge[]): PeyRepo {
  const events = new Set<string>();
  return {
    async recordEvent(e) {
      if (events.has(e.webhookId)) return false;
      events.add(e.webhookId);
      return true;
    },
    async forgetEvent(id) {
      events.delete(id);
    },
    async noteEvent() {},
    async findChargeByTransaction(id) {
      return charges.find((c) => c.kind === "pn" && c.transactionId === id) ?? null;
    },
    async findChargeByQr(id) {
      return charges.find((c) => c.kind === "qr" && c.qrId === id) ?? null;
    },
  };
}

describe("signedPaymentRequest", () => {
  it("is accepted by the real webhook handler as a paid push", async () => {
    const paid: string[] = [];
    const POST = createPeyWebhookHandler({
      markPaid: async (id) => {
        paid.push(id);
        return "paid";
      },
      repo: memoryRepo([
        { id: "c1", kind: "pn", status: "pending", amountCents: 1500, transactionId: "mock_pn_1", qrId: null },
      ]),
    });
    const res = await POST(
      signedPaymentRequest(
        { kind: "pn", transactionId: "mock_pn_1", qrId: null, amountCents: 1500 },
        SECRET,
      ),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ result: "paid" });
    expect(paid).toEqual(["c1"]);
  });

  it("signs a QR payment against the QR id", async () => {
    const paid: string[] = [];
    const POST = createPeyWebhookHandler({
      markPaid: async (id) => {
        paid.push(id);
        return "paid";
      },
      repo: memoryRepo([
        { id: "c2", kind: "qr", status: "pending", amountCents: 2500, transactionId: null, qrId: "mock_qr_1" },
      ]),
    });
    const res = await POST(
      signedPaymentRequest({ kind: "qr", transactionId: null, qrId: "mock_qr_1", amountCents: 2500 }, SECRET),
    );
    expect(res.status).toBe(200);
    expect(paid).toEqual(["c2"]);
  });
});
