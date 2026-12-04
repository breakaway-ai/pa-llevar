import { requirePeyWebhookSecret } from "@/lib/env";
import { orders } from "@/lib/orders";
import { supabasePeyRepo } from "./repo";
import { signedPaymentRequest, type PayableCharge } from "./sign";
import { createPeyWebhookHandler } from "./webhook";

/** Runs the production webhook on a signature we just made. Mock mode only. */
export function deliverMockPayment(charge: PayableCharge): Promise<Response> {
  const request = signedPaymentRequest(charge, requirePeyWebhookSecret());
  const handler = createPeyWebhookHandler({
    markPaid: (chargeId) => orders().markPaid(chargeId),
    repo: supabasePeyRepo(),
  });
  return handler(request);
}
