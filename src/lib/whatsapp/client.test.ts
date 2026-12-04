import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sendImage, sendText, verifyMetaSignature, WhatsAppError } from "./client";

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
