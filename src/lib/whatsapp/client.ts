import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

export class WhatsAppError extends Error {
  readonly status: number;
  readonly code: number | null;

  constructor(status: number, code: number | null, message: string) {
    super(message);
    this.name = "WhatsAppError";
    this.status = status;
    this.code = code;
  }
}

async function sendMessage(
  phoneNumberId: string,
  toWaId: string,
  content: Record<string, unknown>,
): Promise<{ waMessageId: string }> {
  const res = await fetch(
    `https://graph.facebook.com/${env.WHATSAPP_GRAPH_VERSION}/${encodeURIComponent(phoneNumberId)}/messages`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: toWaId, ...content }),
      cache: "no-store",
      // A hung call must fail well inside the function's time limit.
      signal: AbortSignal.timeout(15_000),
    },
  );
  const json = (await res.json().catch(() => undefined)) as
    | { messages?: { id?: string }[]; error?: { message?: string; code?: number } }
    | undefined;
  if (!res.ok) {
    throw new WhatsAppError(
      res.status,
      typeof json?.error?.code === "number" ? json.error.code : null,
      json?.error?.message ?? `WhatsApp respondió ${res.status}`,
    );
  }
  const waMessageId = json?.messages?.[0]?.id;
  if (!waMessageId) throw new WhatsAppError(res.status, null, "WhatsApp no devolvió el id del mensaje");
  return { waMessageId };
}

export function sendText(phoneNumberId: string, toWaId: string, body: string) {
  return sendMessage(phoneNumberId, toWaId, { type: "text", text: { body } });
}

/** Sends an image by public URL. Meta downloads it, so the URL must be reachable from the internet. */
export function sendImage(phoneNumberId: string, toWaId: string, imageUrl: string, caption?: string) {
  return sendMessage(phoneNumberId, toWaId, {
    type: "image",
    image: { link: imageUrl, ...(caption ? { caption } : {}) },
  });
}

/** Checks Meta's `X-Hub-Signature-256: sha256=<hex>` header against the raw request body. */
export function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  if (!signatureHeader?.startsWith("sha256=")) return false;
  const given = Buffer.from(signatureHeader.slice("sha256=".length), "hex");
  const expected = createHmac("sha256", env.WHATSAPP_APP_SECRET).update(rawBody, "utf8").digest();
  return given.length === expected.length && timingSafeEqual(given, expected);
}
