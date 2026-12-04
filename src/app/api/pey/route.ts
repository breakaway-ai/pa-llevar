import { orders } from "@/lib/orders";
import { supabasePeyRepo } from "@/lib/pey/repo";
import { createPeyWebhookHandler } from "@/lib/pey/webhook";

export async function POST(req: Request): Promise<Response> {
  const handler = createPeyWebhookHandler({
    markPaid: (chargeId) => orders().markPaid(chargeId),
    repo: supabasePeyRepo(),
  });
  return handler(req);
}
