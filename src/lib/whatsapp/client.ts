import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { metaAppSecret, requireWhatsAppToken, whatsAppGraphVersion } from "@/lib/env";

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
  token?: string,
): Promise<{ waMessageId: string }> {
  const res = await fetch(
    `https://graph.facebook.com/${whatsAppGraphVersion()}/${encodeURIComponent(phoneNumberId)}/messages`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token ?? requireWhatsAppToken()}`, "Content-Type": "application/json" },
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

export function sendText(phoneNumberId: string, toWaId: string, body: string, token?: string) {
  return sendMessage(phoneNumberId, toWaId, { type: "text", text: { body } }, token);
}

/** Sends an image by public URL. Meta downloads it, so the URL must be reachable from the internet. */
export function sendImage(phoneNumberId: string, toWaId: string, imageUrl: string, caption?: string, token?: string) {
  return sendMessage(
    phoneNumberId,
    toWaId,
    { type: "image", image: { link: imageUrl, ...(caption ? { caption } : {}) } },
    token,
  );
}

/**
 * Uploads the PNG to WhatsApp and sends it by media id.
 * A link can be accepted and then never appear if Meta fails to download it later.
 */
export async function sendImageBytes(
  phoneNumberId: string,
  toWaId: string,
  png: Buffer,
  caption?: string,
  token?: string,
) {
  const auth = token ?? requireWhatsAppToken();
  const mediaId = await uploadMedia(phoneNumberId, png, "image/png", "codi-qr.png", auth);
  await assertMediaStored(mediaId, png.length, auth);
  return sendMessage(
    phoneNumberId,
    toWaId,
    {
      recipient_type: "individual",
      type: "image",
      image: { id: mediaId, ...(caption ? { caption } : {}) },
    },
    auth,
  );
}

/**
 * Multipart with a known length. A streamed FormData can reach Meta without the
 * file bytes; Meta still returns a media id and the chat never shows the image.
 */
function mediaBody(bytes: Buffer, mime: string, filename: string): { body: Buffer; contentType: string } {
  const boundary = `----pallevar${randomUUID().replace(/-/g, "")}`;
  const head = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="messaging_product"\r\n\r\n` +
      `whatsapp\r\n` +
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="type"\r\n\r\n` +
      `${mime}\r\n` +
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="${filename}"\r\n` +
      `Content-Type: ${mime}\r\n\r\n`,
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return { body: Buffer.concat([head, bytes, tail]), contentType: `multipart/form-data; boundary=${boundary}` };
}

async function uploadMedia(
  phoneNumberId: string,
  bytes: Buffer,
  mime: string,
  filename: string,
  token: string,
): Promise<string> {
  const { body, contentType } = mediaBody(bytes, mime, filename);
  const res = await fetch(
    `https://graph.facebook.com/${whatsAppGraphVersion()}/${encodeURIComponent(phoneNumberId)}/media`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": contentType,
        "Content-Length": String(body.length),
      },
      body: new Uint8Array(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    },
  );
  const json = (await res.json().catch(() => undefined)) as
    | { id?: string; error?: { message?: string; code?: number } }
    | undefined;
  const mediaId = json?.id;
  if (!res.ok || !mediaId) {
    throw new WhatsAppError(
      res.status,
      typeof json?.error?.code === "number" ? json.error.code : null,
      json?.error?.message ?? `WhatsApp no aceptó la imagen (${res.status})`,
    );
  }
  return mediaId;
}

/** Meta sometimes stores an empty file and still returns an id. That id never renders. */
async function assertMediaStored(mediaId: string, uploadedBytes: number, token: string): Promise<void> {
  const res = await fetch(`https://graph.facebook.com/${whatsAppGraphVersion()}/${encodeURIComponent(mediaId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json().catch(() => undefined)) as
    | { file_size?: string | number; mime_type?: string; error?: { message?: string; code?: number } }
    | undefined;
  if (!res.ok) {
    console.error(
      `[whatsapp] no se pudo revisar la imagen ${mediaId}: ${res.status} ${json?.error?.message ?? ""}`.trim(),
    );
    return;
  }
  const size = Number(json?.file_size);
  if (Number.isFinite(size) && size > 0 && size < uploadedBytes / 2) {
    throw new WhatsAppError(502, null, `WhatsApp guardó la imagen incompleta (${size} de ${uploadedBytes} bytes)`);
  }
  if (json?.mime_type && !json.mime_type.startsWith("image/")) {
    throw new WhatsAppError(502, null, `WhatsApp guardó el QR como ${json.mime_type}`);
  }
}

/** Checks Meta's `X-Hub-Signature-256: sha256=<hex>` header against the raw request body. */
export function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  if (!signatureHeader?.startsWith("sha256=")) return false;
  const given = Buffer.from(signatureHeader.slice("sha256=".length), "hex");
  const expected = createHmac("sha256", metaAppSecret()).update(rawBody, "utf8").digest();
  return given.length === expected.length && timingSafeEqual(given, expected);
}
