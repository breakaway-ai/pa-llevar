import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  createWhatsAppHandlers,
  failedStatuses,
  parseInbound,
  parseOwnerEchoes,
  type InboundMessage,
  type SaveResult,
} from "./inbound";
import textFixture from "./fixtures/text.json";
import audioFixture from "./fixtures/audio.json";
import imageFixture from "./fixtures/image.json";
import statusFixture from "./fixtures/status.json";
import echoFixture from "./fixtures/echo.json";

describe("parseInbound", () => {
  it("reads a text message with its sender", () => {
    expect(parseInbound(textFixture)).toEqual([
      {
        phoneNumberId: "PNID1",
        waId: "5215512345678",
        profileName: "Ana Cliente",
        waMessageId: "wamid.TEXT1",
        kind: "text",
        text: "Hola, quiero dos de mole",
      },
    ]);
  });

  it("returns nothing for delivery statuses", () => {
    expect(parseInbound(statusFixture)).toEqual([]);
    expect(failedStatuses(statusFixture)).toEqual([]);
  });

  it("reads a failed image delivery", () => {
    const payload = structuredClone(statusFixture) as {
      entry: { changes: { value: { statuses: Record<string, unknown>[] } }[] }[];
    };
    payload.entry[0].changes[0].value.statuses[0] = {
      id: "wamid.QR1",
      status: "failed",
      recipient_id: "5215512345678",
      errors: [{ code: 131053, title: "Media upload error", error_data: { details: "Image file format is not supported" } }],
    };
    expect(failedStatuses(payload)).toEqual([
      {
        id: "wamid.QR1",
        recipient: "5215512345678",
        code: 131053,
        detail: "Image file format is not supported",
      },
    ]);
  });

  it("classifies audio and image messages", () => {
    expect(parseInbound(audioFixture)[0]).toMatchObject({ kind: "audio", text: null });
    expect(parseInbound(imageFixture)[0]).toMatchObject({ kind: "image", text: "mi comprobante" });
  });

  it("marks unsupported types as other", () => {
    const payload = structuredClone(textFixture) as { entry: { changes: { value: { messages: unknown[] } }[] }[] };
    payload.entry[0].changes[0].value.messages = [
      { from: "5215512345678", id: "wamid.LOC1", type: "location", location: { latitude: 1, longitude: 2 } },
    ];
    expect(parseInbound(payload)[0]).toMatchObject({ kind: "other", text: null, waMessageId: "wamid.LOC1" });
  });

  it("drops reactions and system notices, which nobody expects an answer to", () => {
    const payload = (type: string) => ({
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { phone_number_id: "PNID1" },
                messages: [{ from: "5215512345678", id: `wamid.${type}`, type }],
              },
            },
          ],
        },
      ],
    });
    expect(parseInbound(payload("reaction"))).toEqual([]);
    expect(parseInbound(payload("system"))).toEqual([]);
    expect(parseInbound(payload("unsupported"))).toEqual([]);
    expect(parseInbound(payload("sticker"))).toHaveLength(1);
  });

  it("does not treat an owner echo as a customer message", () => {
    expect(parseInbound(echoFixture)).toEqual([]);
    expect(parseOwnerEchoes(echoFixture)).toEqual([
      {
        phoneNumberId: "PNID1",
        wabaId: "100000000000001",
        customerWaId: "5215512345678",
        waMessageId: "wamid.ECHO1",
        kind: "text",
        text: "Ya voy, son dos de mole",
      },
    ]);
  });

  it("survives payloads that are not what Meta documents", () => {
    expect(parseInbound(null)).toEqual([]);
    expect(parseInbound("hola")).toEqual([]);
    expect(parseInbound({ entry: [{ changes: [{ value: { messages: [{ type: "text" }] } }] }] })).toEqual([]);
  });
});

function setup() {
  const seen = new Set<string>();
  const save = vi.fn(async (msg: InboundMessage): Promise<SaveResult> => {
    if (msg.phoneNumberId !== "PNID1") return "unknown_restaurant";
    if (seen.has(msg.waMessageId)) return "duplicate";
    seen.add(msg.waMessageId);
    return "saved";
  });
  const handle = vi.fn(async () => {});
  const onOwnerEcho = vi.fn(async () => {});
  const deferred: Promise<unknown>[] = [];
  const handlers = createWhatsAppHandlers({
    save,
    handle,
    onOwnerEcho,
    defer: (work) => void deferred.push(work()),
  });
  return { ...handlers, save, handle, onOwnerEcho, flush: () => Promise.all(deferred) };
}

function post(payload: unknown, signature?: string | null) {
  const body = JSON.stringify(payload);
  const sig =
    signature === undefined
      ? "sha256=" + createHmac("sha256", "test-whatsapp-app-secret").update(body).digest("hex")
      : signature;
  const headers = new Headers({ "content-type": "application/json" });
  if (sig) headers.set("x-hub-signature-256", sig);
  return new Request("http://localhost/api/whatsapp", { method: "POST", body, headers });
}

describe("webhook verification (GET)", () => {
  it("echoes the challenge when the token matches", async () => {
    const { GET } = setup();
    const res = await GET(
      new Request(
        "http://localhost/api/whatsapp?hub.mode=subscribe&hub.verify_token=test-verify-token&hub.challenge=42",
      ),
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("42");
  });

  it("answers 403 to a wrong token", async () => {
    const { GET } = setup();
    const res = await GET(
      new Request("http://localhost/api/whatsapp?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=42"),
    );
    expect(res.status).toBe(403);
  });
});

describe("inbound messages (POST)", () => {
  it("answers 401 to an invalid signature and processes nothing", async () => {
    const { POST, save, handle, flush } = setup();
    const res = await POST(post(textFixture, "sha256=" + "0".repeat(64)));
    await flush();
    expect(res.status).toBe(401);
    expect(save).not.toHaveBeenCalled();
    expect(handle).not.toHaveBeenCalled();
  });

  it("answers 401 when the signature is missing", async () => {
    const { POST } = setup();
    expect((await POST(post(textFixture, null))).status).toBe(401);
  });

  it("saves a new message and hands it to the bot", async () => {
    const { POST, handle, flush } = setup();
    const res = await POST(post(textFixture));
    await flush();
    expect(res.status).toBe(200);
    expect(handle).toHaveBeenCalledTimes(1);
    expect(handle).toHaveBeenCalledWith(expect.objectContaining({ waMessageId: "wamid.TEXT1", kind: "text" }));
  });

  it("handles a redelivered message only once", async () => {
    const { POST, handle, flush } = setup();
    await POST(post(textFixture));
    const res = await POST(post(textFixture));
    await flush();
    expect(res.status).toBe(200);
    expect(handle).toHaveBeenCalledTimes(1);
  });

  it("ignores messages for a number that is not a restaurant", async () => {
    const { POST, handle, flush } = setup();
    const payload = structuredClone(textFixture);
    payload.entry[0].changes[0].value.metadata.phone_number_id = "OTHER";
    const res = await POST(post(payload));
    await flush();
    expect(res.status).toBe(200);
    expect(handle).not.toHaveBeenCalled();
  });

  it("pauses on an owner echo and does not run the bot", async () => {
    const { POST, handle, onOwnerEcho, flush } = setup();
    const res = await POST(post(echoFixture));
    await flush();
    expect(res.status).toBe(200);
    expect(handle).not.toHaveBeenCalled();
    expect(onOwnerEcho).toHaveBeenCalledWith(expect.objectContaining({ waMessageId: "wamid.ECHO1" }));
  });

  it("answers 500 when the owner echo could not be saved, so Meta retries", async () => {
    const { POST, onOwnerEcho } = setup();
    onOwnerEcho.mockRejectedValueOnce(new Error("db down"));
    expect((await POST(post(echoFixture))).status).toBe(500);
  });

  it("answers 200 to delivery statuses without doing work", async () => {
    const { POST, save, flush } = setup();
    const res = await POST(post(statusFixture));
    await flush();
    expect(res.status).toBe(200);
    expect(save).not.toHaveBeenCalled();
  });

  it("keeps answering 200 when the bot fails, so Meta does not redeliver", async () => {
    const { POST, handle, flush } = setup();
    handle.mockRejectedValueOnce(new Error("boom"));
    const res = await POST(post(textFixture));
    await flush();
    expect(res.status).toBe(200);
  });

  it("answers 500 when the message could not be saved, so Meta retries", async () => {
    const { POST, save } = setup();
    save.mockRejectedValueOnce(new Error("db down"));
    expect((await POST(post(textFixture))).status).toBe(500);
  });
});
