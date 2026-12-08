import { env } from "@/lib/env";
import { verifyMetaSignature } from "./client";

export type InboundMessage = {
  /** The restaurant's WhatsApp number id, as Meta reports it. */
  phoneNumberId: string;
  /** The customer's WhatsApp id. Replies go to this exact value. */
  waId: string;
  profileName: string | null;
  waMessageId: string;
  kind: "text" | "audio" | "image" | "other";
  /** Message text, or the caption of an image. */
  text: string | null;
};

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.length > 0 ? v : null);

function classify(message: Record<string, unknown>): Pick<InboundMessage, "kind" | "text"> {
  switch (message.type) {
    case "text":
      return { kind: "text", text: str(obj(message.text).body) };
    case "button":
      return { kind: "text", text: str(obj(message.button).text) };
    case "interactive": {
      const interactive = obj(message.interactive);
      return {
        kind: "text",
        text: str(obj(interactive.button_reply).title) ?? str(obj(interactive.list_reply).title),
      };
    }
    case "audio":
      return { kind: "audio", text: null };
    case "image":
      return { kind: "image", text: str(obj(message.image).caption) };
    default:
      return { kind: "other", text: null };
  }
}

/** Things WhatsApp reports as messages that are not something the customer wrote to us. */
const SILENT_TYPES = new Set(["reaction", "system", "unsupported"]);

/** Extracts customer messages from a Meta webhook payload. Statuses and malformed entries yield nothing. */
export function parseInbound(payload: unknown): InboundMessage[] {
  const out: InboundMessage[] = [];
  for (const entry of arr(obj(payload).entry)) {
    for (const change of arr(obj(entry).changes)) {
      const value = obj(obj(change).value);
      const phoneNumberId = str(obj(value.metadata).phone_number_id);
      if (!phoneNumberId) continue;
      const names = new Map<string, string>();
      for (const contact of arr(value.contacts)) {
        const waId = str(obj(contact).wa_id);
        const name = str(obj(obj(contact).profile).name);
        if (waId && name) names.set(waId, name);
      }
      for (const raw of arr(value.messages)) {
        const message = obj(raw);
        const waId = str(message.from);
        const waMessageId = str(message.id);
        if (!waId || !waMessageId) continue;
        // A thumbs up on "Pago recibido" is not a message to answer.
        if (SILENT_TYPES.has(String(message.type))) continue;
        out.push({
          phoneNumberId,
          waId,
          profileName: names.get(waId) ?? null,
          waMessageId,
          ...classify(message),
        });
      }
    }
  }
  return out;
}

export type SaveResult = "saved" | "duplicate" | "unknown_restaurant";

export type FailedStatus = { id: string; recipient: string; code: number | null; detail: string };

/** Image sends can return a message id and then fail. The failure only shows up here. */
export function failedStatuses(payload: unknown): FailedStatus[] {
  const out: FailedStatus[] = [];
  for (const entry of arr(obj(payload).entry)) {
    for (const change of arr(obj(entry).changes)) {
      for (const raw of arr(obj(obj(change).value).statuses)) {
        const status = obj(raw);
        if (status.status !== "failed") continue;
        const id = str(status.id);
        if (!id) continue;
        const error = obj(arr(status.errors)[0]);
        const data = obj(error.error_data);
        out.push({
          id,
          recipient: str(status.recipient_id) ?? "-",
          code: typeof error.code === "number" ? error.code : null,
          detail: str(data.details) ?? str(error.message) ?? str(error.title) ?? "sin detalle",
        });
      }
    }
  }
  return out;
}

/** A message the owner sent from the WhatsApp Business app (smb_message_echoes). */
export type OwnerEcho = {
  phoneNumberId: string;
  wabaId: string | null;
  /** Who they wrote to. Replies from the customer still arrive with this id. */
  customerWaId: string;
  waMessageId: string;
  kind: InboundMessage["kind"];
  text: string | null;
};

/**
 * Messages the business sent from the WhatsApp app. They are not customer
 * messages: `parseInbound` ignores them, and the bot must not answer them.
 */
export function parseOwnerEchoes(payload: unknown): OwnerEcho[] {
  const out: OwnerEcho[] = [];
  for (const entry of arr(obj(payload).entry)) {
    const wabaId = str(obj(entry).id);
    for (const change of arr(obj(entry).changes)) {
      const rawChange = obj(change);
      if (rawChange.field !== "smb_message_echoes") continue;
      const value = obj(rawChange.value);
      const phoneNumberId = str(obj(value.metadata).phone_number_id);
      if (!phoneNumberId) continue;
      for (const raw of arr(value.message_echoes)) {
        const message = obj(raw);
        const customerWaId = str(message.to) ?? str(message.to_user_id);
        const waMessageId = str(message.id);
        if (!customerWaId || !waMessageId) continue;
        out.push({ phoneNumberId, wabaId, customerWaId, waMessageId, ...classify(message) });
      }
    }
  }
  return out;
}

export type WhatsAppWebhookDeps = {
  /** Stores the message and its customer. "duplicate" when this waMessageId was already stored. */
  save: (msg: InboundMessage) => Promise<SaveResult>;
  /** The bot. Runs after the response was sent. */
  handle: (msg: InboundMessage) => Promise<void>;
  /** Schedules work to run after the response (`after` from next/server in production). */
  defer: (work: () => Promise<void>) => void;
  /** Stores the owner's manual reply and pauses the bot for that customer. */
  onOwnerEcho: (echo: OwnerEcho) => Promise<void>;
};

/** Builds the GET (verification) and POST (messages) handlers of the WhatsApp webhook route. */
export function createWhatsAppHandlers(deps: WhatsAppWebhookDeps) {
  async function GET(req: Request): Promise<Response> {
    const params = new URL(req.url).searchParams;
    if (params.get("hub.mode") === "subscribe" && params.get("hub.verify_token") === env.WHATSAPP_VERIFY_TOKEN) {
      return new Response(params.get("hub.challenge") ?? "", { status: 200 });
    }
    return new Response("Forbidden", { status: 403 });
  }

  async function POST(req: Request): Promise<Response> {
    const rawBody = await req.text();
    if (!verifyMetaSignature(rawBody, req.headers.get("x-hub-signature-256"))) {
      return Response.json({ error: "invalid signature" }, { status: 401 });
    }
    let payload: unknown;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return Response.json({ ok: true });
    }

    for (const failure of failedStatuses(payload)) {
      console.error(
        `[whatsapp] mensaje ${failure.id} a ${failure.recipient} falló: ${failure.code ?? "-"} ${failure.detail}`,
      );
    }

    // Saving happens before answering: if it fails Meta redelivers and nothing is lost.
    const fresh: InboundMessage[] = [];
    try {
      for (const msg of parseInbound(payload)) {
        if ((await deps.save(msg)) === "saved") fresh.push(msg);
      }
      for (const echo of parseOwnerEchoes(payload)) {
        await deps.onOwnerEcho(echo);
      }
    } catch (err) {
      console.error("[whatsapp] no se pudo guardar un mensaje entrante", err);
      return Response.json({ error: "processing failed" }, { status: 500 });
    }

    // Meta expects an answer within seconds; the bot's reply takes longer, so it runs afterwards.
    for (const msg of fresh) {
      deps.defer(async () => {
        try {
          await deps.handle(msg);
        } catch (err) {
          console.error(`[whatsapp] el bot falló con el mensaje ${msg.waMessageId}`, err);
        }
      });
    }
    return Response.json({ ok: true });
  }

  return { GET, POST };
}
