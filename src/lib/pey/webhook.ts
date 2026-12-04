import { Webhook } from "standardwebhooks";
import { env } from "@/lib/env";
import { pesosToCents } from "@/lib/domain/money";

export type PeyEvent = {
  /** `webhook-id` header: pey's idempotency key for this delivery. */
  webhookId: string;
  type: string;
  transactionId?: string;
  codiQrId?: string;
  amountCents?: number;
  raw: unknown;
};

export type PeyCharge = {
  id: string;
  kind: "pn" | "qr";
  status: "pending" | "paid" | "expired";
  amountCents: number;
  transactionId: string | null;
  qrId: string | null;
};

/** Storage the webhook needs. Backed by Supabase in production, in memory in tests. */
export type PeyRepo = {
  /** Stores the event. Resolves to false when this webhookId was already stored. */
  recordEvent(e: PeyEvent): Promise<boolean>;
  forgetEvent(webhookId: string): Promise<void>;
  noteEvent(webhookId: string, note: string): Promise<void>;
  findChargeByTransaction(transactionId: string): Promise<PeyCharge | null>;
  findChargeByQr(qrId: string): Promise<PeyCharge | null>;
};

export type PeyEventResult =
  | "paid"
  | "duplicate"
  | "extra_payment"
  | "unknown_charge"
  | "amount_mismatch"
  | "ignored";

export type PeyWebhookDeps = {
  /**
   * Marks the charge and its order as paid and notifies whoever needs to know. Must be
   * idempotent. "already_paid" means the order was paid before through another charge.
   */
  markPaid: (chargeId: string) => Promise<"paid" | "already_paid">;
  repo: PeyRepo;
};

const PUSH_PAID = "codi.pn.payment_received";
const QR_PAID = "codi.qr.payment_received";

const str = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : undefined);

/** Checks the Standard Webhooks signature and returns the parsed event. Throws when it is not valid. */
export function verifyPeyWebhook(rawBody: string, headers: Headers): PeyEvent {
  const webhookId = headers.get("webhook-id");
  if (!webhookId) throw new Error("Falta la cabecera webhook-id");
  const payload = new Webhook(env.PEY_WEBHOOK_SECRET).verify(rawBody, {
    "webhook-id": webhookId,
    "webhook-timestamp": headers.get("webhook-timestamp") ?? "",
    "webhook-signature": headers.get("webhook-signature") ?? "",
  }) as Record<string, unknown> | null;
  const data = payload && typeof payload === "object" ? payload : {};
  return {
    webhookId,
    type: str(data.type) ?? "unknown",
    transactionId: str(data.transactionId),
    codiQrId: str(data.codiQrId),
    amountCents: typeof data.amount === "number" ? pesosToCents(data.amount) : undefined,
    raw: payload,
  };
}

/**
 * Applies one payment notification. Safe against redeliveries: each webhookId is
 * processed once. If marking the charge fails the event is forgotten and the
 * error rethrown, so pey's retry gets a clean second attempt.
 */
export async function handlePeyEvent(e: PeyEvent, deps: PeyWebhookDeps): Promise<PeyEventResult> {
  const { repo } = deps;
  if (!(await repo.recordEvent(e))) return "duplicate";
  if (e.type !== PUSH_PAID && e.type !== QR_PAID) return "ignored";

  const settle = async (result: Exclude<PeyEventResult, "paid" | "duplicate" | "ignored">) => {
    await repo.noteEvent(e.webhookId, result);
    return result;
  };

  try {
    // A QR can be paid several times, each with a new transaction id, so it is matched by QR id.
    const charge =
      e.type === QR_PAID
        ? e.codiQrId
          ? await repo.findChargeByQr(e.codiQrId)
          : null
        : e.transactionId
          ? await repo.findChargeByTransaction(e.transactionId)
          : null;
    if (!charge) return await settle("unknown_charge");
    if (charge.status === "paid") return await settle("extra_payment");
    if (e.amountCents === undefined || e.amountCents < charge.amountCents) {
      return await settle("amount_mismatch");
    }
    // The money arrived, so an expired charge is still credited.
    // Push and QR of one order can both be paid: the second one must stay visible.
    if ((await deps.markPaid(charge.id)) === "already_paid") return await settle("extra_payment");
    return "paid";
  } catch (err) {
    await repo.forgetEvent(e.webhookId).catch(() => {});
    throw err;
  }
}

/** Builds the POST handler for the pey webhook route. */
export function createPeyWebhookHandler(deps: PeyWebhookDeps) {
  return async function POST(req: Request): Promise<Response> {
    const rawBody = await req.text();
    let event: PeyEvent;
    try {
      event = verifyPeyWebhook(rawBody, req.headers);
    } catch {
      return Response.json({ error: "invalid signature" }, { status: 401 });
    }
    try {
      const result = await handlePeyEvent(event, deps);
      if (result !== "paid" && result !== "duplicate" && result !== "ignored") {
        console.warn(`[pey] aviso ${event.webhookId} sin aplicar: ${result}`);
      }
      return Response.json({ result });
    } catch (err) {
      console.error(`[pey] error al procesar el aviso ${event.webhookId}`, err);
      return Response.json({ error: "processing failed" }, { status: 500 });
    }
  };
}
