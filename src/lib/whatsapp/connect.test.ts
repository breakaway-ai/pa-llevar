import { afterEach, describe, expect, it, vi } from "vitest";
import {
  exchangeEmbeddedSignupCode,
  listPhoneNumbers,
  MetaError,
  subscribeWabaWebhook,
  subscriptionAlreadyGone,
  unsubscribeWabaApp,
  wabaIdFromToken,
} from "./connect";

const config = { appId: "111", appSecret: "app-secret", graphVersion: "v25.0" };

function route(handler: (url: string, init?: RequestInit) => unknown) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const body = handler(url, init);
    const status = body && typeof body === "object" && "status" in body ? Number(body.status) : 200;
    const json = body && typeof body === "object" && "json" in body ? body.json : body;
    return new Response(JSON.stringify(json), { status });
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("exchangeEmbeddedSignupCode", () => {
  it("trades the code for a token without putting the secret in the path", async () => {
    const fetchImpl = route((url) => {
      const parsed = new URL(url);
      expect(parsed.pathname).toBe("/v25.0/oauth/access_token");
      expect(parsed.searchParams.get("code")).toBe("auth-code");
      expect(parsed.searchParams.get("client_secret")).toBe("app-secret");
      return { access_token: "bisu-token" };
    });
    expect(await exchangeEmbeddedSignupCode("auth-code", config, fetchImpl)).toEqual({ accessToken: "bisu-token" });
  });

  it("surfaces Meta's error message", async () => {
    const fetchImpl = route(() => ({ status: 400, json: { error: { message: "code used" } } }));
    const err = await exchangeEmbeddedSignupCode("auth-code", config, fetchImpl).catch((e) => e);
    expect(err).toBeInstanceOf(MetaError);
    expect(err.message).toBe("code used");
  });
});

describe("wabaIdFromToken", () => {
  it("reads the WABA from the token scopes", async () => {
    const fetchImpl = route(() => ({
      data: {
        granular_scopes: [{ scope: "whatsapp_business_management", target_ids: ["998877"] }],
      },
    }));
    expect(await wabaIdFromToken("bisu-token", config, fetchImpl)).toBe("998877");
  });
});

describe("subscribeWabaWebhook", () => {
  it("subscribes the WABA and then sets the override, never the app webhook or register", async () => {
    const calls: { url: string; body?: string }[] = [];
    const fetchImpl = route((url, init) => {
      calls.push({ url, body: init?.body ? String(init.body) : undefined });
      return { success: true };
    });
    await subscribeWabaWebhook(
      {
        wabaId: "998877",
        token: "bisu-token",
        graphVersion: "v25.0",
        callbackUrl: "https://pallevar.example/api/whatsapp",
        verifyToken: "verify-me",
      },
      fetchImpl,
    );
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v25.0/998877/subscribed_apps",
      "/v25.0/998877/subscribed_apps",
    ]);
    expect(calls[0].body).toBeUndefined();
    expect(JSON.parse(calls[1].body!)).toEqual({
      override_callback_uri: "https://pallevar.example/api/whatsapp",
      verify_token: "verify-me",
    });
    expect(calls.some((call) => call.url.includes("/register") || call.url.endsWith("/subscriptions"))).toBe(false);
  });
});

describe("unsubscribeWabaApp", () => {
  it("deletes only this WABA subscription", async () => {
    const calls: { url: string; method?: string }[] = [];
    const fetchImpl = route((url, init) => {
      calls.push({ url, method: init?.method });
      return { success: true };
    });
    await unsubscribeWabaApp({ wabaId: "998877", token: "bisu-token", graphVersion: "v25.0" }, fetchImpl);
    expect(calls).toEqual([{ url: "https://graph.facebook.com/v25.0/998877/subscribed_apps", method: "DELETE" }]);
    expect(calls.some((call) => call.url.includes("/register") || call.url.endsWith("/subscriptions"))).toBe(false);
  });

  it("treats an already removed subscription as gone", () => {
    expect(subscriptionAlreadyGone("App is not subscribed to this WABA")).toBe(true);
    expect(subscriptionAlreadyGone("token expired")).toBe(false);
  });
});

describe("listPhoneNumbers", () => {
  it("returns the numbers on the WABA", async () => {
    const fetchImpl = route(() => ({
      data: [{ id: "555", display_phone_number: "+52 55 0000 0000" }],
    }));
    expect(await listPhoneNumbers("998877", "bisu-token", "v25.0", fetchImpl)).toEqual([
      { id: "555", displayPhone: "+52 55 0000 0000" },
    ]);
  });
});
