import { timingSafeEqual } from "node:crypto";
import { peyMode, requirePeyWebhookSecret } from "@/lib/env";
import { adminDb } from "@/lib/db/admin";
import { deliverMockPayment } from "@/lib/pey/mock";
import type { PayableCharge } from "@/lib/pey/sign";

function authorized(header: string | null): boolean {
  let expected: string;
  try {
    expected = requirePeyWebhookSecret();
  } catch {
    return false;
  }
  if (!header) return false;
  const given = Buffer.from(header);
  const want = Buffer.from(expected);
  return given.length === want.length && timingSafeEqual(given, want);
}

/** Hidden outside mock mode. A GET used to answer 405, which showed the route exists. */
export function GET(): Response {
  return Response.json({ error: "not found" }, { status: 404 });
}

/**
 * Development-only. With PEY_MODE=mock, posts a signed payment webhook through
 * the same handler pey uses. Refuses to exist in live mode.
 */
export async function POST(req: Request): Promise<Response> {
  if (peyMode() !== "mock") return Response.json({ error: "not found" }, { status: 404 });
  if (!authorized(req.headers.get("x-pey-mock-secret"))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: { chargeId?: unknown; orderId?: unknown };
  try {
    body = (await req.json()) as { chargeId?: unknown; orderId?: unknown };
  } catch {
    return Response.json({ error: "invalid json" }, { status: 400 });
  }
  const chargeId = typeof body.chargeId === "string" ? body.chargeId : null;
  const orderId = typeof body.orderId === "string" ? body.orderId : null;
  if (!chargeId && !orderId) return Response.json({ error: "chargeId or orderId required" }, { status: 400 });

  let query = adminDb()
    .from("charges")
    .select("id, kind, pey_transaction_id, pey_qr_id, amount_cents, status")
    .eq("status", "pending");
  query = chargeId ? query.eq("id", chargeId) : query.eq("order_id", orderId!);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) return Response.json({ error: "lookup failed" }, { status: 500 });
  if (!data) return Response.json({ error: "no pending charge" }, { status: 404 });

  const charge: PayableCharge = {
    kind: data.kind,
    transactionId: data.pey_transaction_id,
    qrId: data.pey_qr_id,
    amountCents: data.amount_cents,
  };
  const res = await deliverMockPayment(charge);
  const payload = await res.json().catch(() => ({ error: "empty" }));
  return Response.json(payload, { status: res.status });
}
