import { describe, expect, it } from "vitest";
import {
  botPauseMinutes,
  DEFAULT_AI_MODEL,
  getEnv,
  metaAppSecret,
  missingMetaSignup,
  peyMode,
  requireAiModel,
  requireMetaSignup,
  requirePeyApiKey,
  requireSupabase,
} from "./env";

const supabase = {
  NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
};

const fullEnv = {
  ...supabase,
  PEY_API_KEY: "pk",
  PEY_WEBHOOK_SECRET: "whsec_x",
  WHATSAPP_TOKEN: "wt",
  WHATSAPP_APP_SECRET: "ws",
  WHATSAPP_VERIFY_TOKEN: "wv",
  WHATSAPP_GRAPH_VERSION: "v99.0",
  APP_URL: "https://pallevar.example",
};

describe("getEnv", () => {
  it("lists the missing Supabase variables and ignores unused features", () => {
    expect(() => getEnv({})).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
    expect(() => getEnv({})).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(() => getEnv({})).not.toThrow(/PEY_API_KEY/);
    expect(() => getEnv({})).not.toThrow(/WHATSAPP_TOKEN/);
  });

  it("boots with only Supabase and leaves feature secrets unset", () => {
    const e = getEnv(supabase);
    expect(e.PEY_API_KEY).toBeUndefined();
    expect(e.WHATSAPP_TOKEN).toBeUndefined();
    expect(e.AI_GATEWAY_API_KEY).toBeUndefined();
    expect(e.PEY_MODE).toBe("live");
    expect(e.AI_GATEWAY_MODEL).toBe(DEFAULT_AI_MODEL);
    expect(e.WHATSAPP_GRAPH_VERSION).toBe("v25.0");
    expect(e.BOT_PAUSE_MINUTES).toBe(30);
  });

  it("parses DEMO_CHARGE_CENTS as a number", () => {
    expect(getEnv({ ...fullEnv, DEMO_CHARGE_CENTS: "1" }).DEMO_CHARGE_CENTS).toBe(1);
  });

  it("leaves DEMO_CHARGE_CENTS undefined when absent or empty", () => {
    expect(getEnv(fullEnv).DEMO_CHARGE_CENTS).toBeUndefined();
    expect(getEnv({ ...fullEnv, DEMO_CHARGE_CENTS: "" }).DEMO_CHARGE_CENTS).toBeUndefined();
  });

  it("rejects an unknown payment mode", () => {
    expect(() => getEnv({ ...supabase, PEY_MODE: "sandbox" })).toThrow(/PEY_MODE/);
  });
});

describe("feature checks", () => {
  it("requires only the Supabase trio", () => {
    expect(requireSupabase(supabase)).toEqual({
      url: supabase.NEXT_PUBLIC_SUPABASE_URL,
      anonKey: supabase.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      serviceRoleKey: supabase.SUPABASE_SERVICE_ROLE_KEY,
    });
    expect(() => requireSupabase({})).toThrow(/NEXT_PUBLIC_SUPABASE_ANON_KEY/);
    expect(() => requireSupabase({})).not.toThrow(/AI_GATEWAY_API_KEY/);
  });

  it("asks for AI Gateway only when Claude runs, and defaults to Sonnet", async () => {
    await expect(requireAiModel({})).rejects.toThrow(/AI_GATEWAY_API_KEY/);
    await expect(requireAiModel({})).rejects.not.toThrow(/PEY_API_KEY/);
    await expect(requireAiModel({ AI_GATEWAY_API_KEY: "gw" })).resolves.toBe("anthropic/claude-sonnet-5.5");
    await expect(requireAiModel({ VERCEL_OIDC_TOKEN: "oidc" })).resolves.toBe(DEFAULT_AI_MODEL);
    await expect(requireAiModel({ AI_GATEWAY_API_KEY: "gw", AI_GATEWAY_MODEL: "anthropic/claude-opus-5.5" })).resolves.toBe(
      "anthropic/claude-opus-5.5",
    );
  });

  it("requires the pey API key only for live charges", () => {
    expect(() => requirePeyApiKey({})).toThrow(/PEY_API_KEY/);
    expect(() => requirePeyApiKey({})).not.toThrow(/WHATSAPP_TOKEN/);
    expect(peyMode({})).toBe("live");
    expect(peyMode({ PEY_MODE: "mock" })).toBe("mock");
  });

  it("accepts either Meta app secret and refuses a mismatch", () => {
    expect(metaAppSecret({ WHATSAPP_APP_SECRET: "ws" })).toBe("ws");
    expect(metaAppSecret({ META_APP_SECRET: "ms" })).toBe("ms");
    expect(() => metaAppSecret({ META_APP_SECRET: "ms", WHATSAPP_APP_SECRET: "ws" })).toThrow(/no coinciden/);
    expect(() => metaAppSecret({})).toThrow(/META_APP_SECRET/);
  });

  it("lists what Embedded Signup still needs", () => {
    expect(missingMetaSignup({})).toEqual([
      "META_APP_ID",
      "META_APP_SECRET",
      "META_EMBEDDED_SIGNUP_CONFIG_ID",
      "WHATSAPP_VERIFY_TOKEN",
      "APP_URL",
    ]);
    expect(
      missingMetaSignup({
        META_APP_ID: "1",
        WHATSAPP_APP_SECRET: "ws",
        META_EMBEDDED_SIGNUP_CONFIG_ID: "cfg",
        WHATSAPP_VERIFY_TOKEN: "vt",
        APP_URL: "https://pallevar.example/",
      }),
    ).toEqual([]);
    expect(requireMetaSignup({
      META_APP_ID: "1",
      META_APP_SECRET: "ms",
      META_EMBEDDED_SIGNUP_CONFIG_ID: "cfg",
      WHATSAPP_VERIFY_TOKEN: "vt",
      APP_URL: "https://pallevar.example/",
    }).appUrl).toBe("https://pallevar.example");
  });

  it("defaults the handoff pause to 30 minutes", () => {
    expect(botPauseMinutes({})).toBe(30);
    expect(botPauseMinutes({ BOT_PAUSE_MINUTES: "15" })).toBe(15);
    expect(() => botPauseMinutes({ BOT_PAUSE_MINUTES: "0" })).toThrow(/BOT_PAUSE_MINUTES/);
  });
});
