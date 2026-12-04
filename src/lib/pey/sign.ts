import { Webhook } from "standardwebhooks";
import { centsToPesos } from "@/lib/domain/money";

export type PayableCharge = {
  kind: "pn" | "qr";
  transactionId: string | null;
  qrId: string | null;
  amountCents: number;
};

/** The JSON body pey would POST when this charge is paid. */
export function paymentPayload(charge: PayableCharge): Record<string, unknown> {
  if (charge.kind === "pn") {
    if (!charge.transactionId) throw new Error("El cobro push no tiene identificador");
    return {
      type: "codi.pn.payment_received",
      transactionId: charge.transactionId,
      amount: centsToPesos(charge.amountCents),
    };
  }
  if (!charge.qrId) throw new Error("El cobro QR no tiene identificador");
  return {
    type: "codi.qr.payment_received",
    codiQrId: charge.qrId,
    transactionId: charge.transactionId ?? `mock_tx_${charge.qrId}`,
    amount: centsToPesos(charge.amountCents),
  };
}

/**
 * A Standard Webhooks request identical to the one pey sends. The real
 * `/api/pey` handler verifies it, so mock mode exercises the same path.
 */
export function signedPaymentRequest(charge: PayableCharge, secret: string, webhookId?: string): Request {
  const id = webhookId ?? `msg_${crypto.randomUUID()}`;
  const body = JSON.stringify(paymentPayload(charge));
  const now = new Date();
  const headers = new Headers({
    "content-type": "application/json",
    "webhook-id": id,
    "webhook-timestamp": String(Math.floor(now.getTime() / 1000)),
    "webhook-signature": new Webhook(secret).sign(id, now, body),
  });
  return new Request("https://internal/api/pey", { method: "POST", body, headers });
}
