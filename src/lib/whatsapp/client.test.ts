import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sendImage, sendImageBytes, sendText, verifyMetaSignature, WhatsAppError } from "./client";

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

function lastCall(fn: ReturnType<typeof mockFetch>) {
  const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
  return { url, init, body: JSON.parse(String(init.body)) };
}

afterEach(() => vi.unstubAllGlobals());

describe("sendText", () => {
  it("posts a text message to the Cloud API", async () => {
    const fn = mockFetch(200, { messaging_product: "whatsapp", messages: [{ id: "wamid.OUT1" }] });
    expect(await sendText("PNID1", "5215512345678", "¡Hola!")).toEqual({ waMessageId: "wamid.OUT1" });
    const { url, init, body } = lastCall(fn);
    expect(url).toBe("https://graph.facebook.com/v25.0/PNID1/messages");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-whatsapp-token");
    expect(body).toEqual({
      messaging_product: "whatsapp",
      to: "5215512345678",
      type: "text",
      text: { body: "¡Hola!" },
    });
  });

  it("uses the restaurant token when the caller has one", async () => {
    const fn = mockFetch(200, { messages: [{ id: "wamid.OWN" }] });
    await sendText("PNID1", "5215512345678", "Hola", "restaurant-token");
    expect(new Headers(lastCall(fn).init.headers).get("authorization")).toBe("Bearer restaurant-token");
  });

  it("throws WhatsAppError with Meta's message", async () => {
    mockFetch(400, { error: { message: "Recipient not in allowed list", code: 131030 } });
    const err = await sendText("PNID1", "5215512345678", "x").catch((e) => e);
    expect(err).toBeInstanceOf(WhatsAppError);
    expect(err.status).toBe(400);
    expect(err.code).toBe(131030);
    expect(err.message).toContain("allowed list");
  });
});

describe("sendImage", () => {
  it("posts an image by link with its caption", async () => {
    const fn = mockFetch(200, { messages: [{ id: "wamid.OUT2" }] });
    expect(await sendImage("PNID1", "5215512345678", "https://x.test/menu.png", "Menú de hoy")).toEqual({
      waMessageId: "wamid.OUT2",
    });
    expect(lastCall(fn).body).toEqual({
      messaging_product: "whatsapp",
      to: "5215512345678",
      type: "image",
      image: { link: "https://x.test/menu.png", caption: "Menú de hoy" },
    });
  });

  it("omits the caption when there is none", async () => {
    const fn = mockFetch(200, { messages: [{ id: "wamid.OUT3" }] });
    await sendImage("PNID1", "5215512345678", "https://x.test/qr.png");
    expect(lastCall(fn).body.image).toEqual({ link: "https://x.test/qr.png" });
  });
});

describe("sendImageBytes", () => {
  it("uploads the png and sends it by media id", async () => {
    const png = Buffer.from("hola-qr-png-bytes-hola-qr-png-bytes");
    const fn = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "media-1" }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ file_size: png.length, mime_type: "image/png" }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ messages: [{ id: "wamid.QR" }] }), { status: 200 }));
    vi.stubGlobal("fetch", fn);

    expect(await sendImageBytes("PNID1", "5215512345678", png, "Escanea", "restaurant-token")).toEqual({
      waMessageId: "wamid.QR",
    });

    const [uploadUrl, uploadInit] = fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(uploadUrl).toBe("https://graph.facebook.com/v25.0/PNID1/media");
    expect(uploadInit.method).toBe("POST");
    const uploadHeaders = new Headers(uploadInit.headers);
    expect(uploadHeaders.get("authorization")).toBe("Bearer restaurant-token");
    expect(uploadHeaders.get("content-type")).toMatch(/^multipart\/form-data; boundary=/);
    expect(uploadHeaders.get("content-length")).toBe(String(Buffer.from(uploadInit.body as Uint8Array).length));
    const raw = Buffer.from(uploadInit.body as Uint8Array).toString("latin1");
    expect(raw).toContain('name="messaging_product"');
    expect(raw).toContain("whatsapp");
    expect(raw).toContain('name="file"; filename="codi-qr.png"');
    expect(raw).toContain("Content-Type: image/png");
    expect(raw).toContain(png.toString("latin1"));

    const [checkUrl] = fn.mock.calls[1] as unknown as [string, RequestInit];
    expect(checkUrl).toBe("https://graph.facebook.com/v25.0/media-1");

    const [sendUrl, sendInit] = fn.mock.calls[2] as unknown as [string, RequestInit];
    expect(sendUrl).toBe("https://graph.facebook.com/v25.0/PNID1/messages");
    expect(JSON.parse(String(sendInit.body))).toEqual({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: "5215512345678",
      type: "image",
      image: { id: "media-1", caption: "Escanea" },
    });
    expect(new Headers(sendInit.headers).get("authorization")).toBe("Bearer restaurant-token");
  });

  it("refuses to send a media id that WhatsApp stored incomplete", async () => {
    const png = Buffer.from("hola-qr-png-bytes-hola-qr-png-bytes");
    const fn = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "media-1" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ file_size: 1, mime_type: "image/png" }), { status: 200 }));
    vi.stubGlobal("fetch", fn);
    const err = await sendImageBytes("PNID1", "5215512345678", png, "Escanea").catch((e) => e);
    expect(err).toBeInstanceOf(WhatsAppError);
    expect(err.message).toContain("incompleta");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("does not send the message when WhatsApp rejects the image", async () => {
    const fn = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: { message: "Media upload error", code: 131053 } }), { status: 400 }),
    );
    vi.stubGlobal("fetch", fn);
    const err = await sendImageBytes("PNID1", "5215512345678", Buffer.from("x"), "Escanea").catch((e) => e);
    expect(err).toBeInstanceOf(WhatsAppError);
    expect(err.code).toBe(131053);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("verifyMetaSignature", () => {
  const body = '{"object":"whatsapp_business_account"}';
  const good = "sha256=" + createHmac("sha256", "test-whatsapp-app-secret").update(body).digest("hex");

  it("accepts the right signature", () => {
    expect(verifyMetaSignature(body, good)).toBe(true);
  });

  it("rejects a tampered body, a wrong signature and a missing one", () => {
    expect(verifyMetaSignature(body + " ", good)).toBe(false);
    expect(verifyMetaSignature(body, "sha256=" + "0".repeat(64))).toBe(false);
    expect(verifyMetaSignature(body, "sha256=abc")).toBe(false);
    expect(verifyMetaSignature(body, good.replace("sha256=", ""))).toBe(false);
    expect(verifyMetaSignature(body, null)).toBe(false);
  });
});

it("gives up on a request that hangs instead of holding the function open", async () => {
  const fn = mockFetch(200, { messages: [{ id: "wamid.X" }] });
  await sendText("PNID1", "5215512345678", "Hola");
  expect(lastCallSignal(fn)).toBeInstanceOf(AbortSignal);
});

function lastCallSignal(fn: ReturnType<typeof mockFetch>) {
  return (fn.mock.calls[0] as unknown as [string, RequestInit])[1].signal;
}
