import { describe, expect, it } from "vitest";
import {
  botPauseMinutes,
  DEFAULT_DIRECT_MODEL,
  DEFAULT_GATEWAY_MODEL,
  getEnv,
  metaAppSecret,
  missingMetaSignup,
  peyMode,
  requireAnthropic,
  requireClaude,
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
  ANTHROPIC_API_KEY: "ak",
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
    expect(e.ANTHROPIC_API_KEY).toBeUndefined();
    expect(e.AI_GATEWAY_API_KEY).toBeUndefined();
    expect(e.PEY_MODE).toBe("live");
    expect(e.ANTHROPIC_MODEL).toBe("claude-opus-5-5");
    expect(e.AI_GATEWAY_MODEL).toBe(DEFAULT_GATEWAY_MODEL);
    expect(e.WHATSAPP_GRAPH_VERSION).toBe("v25.0");
    expect(e.BOT_PAUSE_MINUTES).toBe(30);
  });

  it("parses DEMO_CHARGE_CENTS as a number and defaults the model", () => {
    const e = getEnv({ ...fullEnv, DEMO_CHARGE_CENTS: "1", ANTHROPIC_MODEL: undefined });
    expect(e.DEMO_CHARGE_CENTS).toBe(1);
    expect(e.ANTHROPIC_MODEL).toBe("claude-opus-5-5");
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
    expect(() => requireSupabase({})).not.toThrow(/ANTHROPIC_API_KEY/);
  });

  it("requires the Anthropic key only for that feature", () => {
    expect(() => requireAnthropic({})).toThrow(/ANTHROPIC_API_KEY/);
    expect(() => requireAnthropic({})).not.toThrow(/PEY_API_KEY/);
    expect(requireAnthropic({ ANTHROPIC_API_KEY: "ak" })).toEqual({
      apiKey: "ak",
      model: "claude-opus-5-5",
    });
  });

  it("asks for Claude only when that feature runs, and prefers the gateway", async () => {
    await expect(requireClaude({})).rejects.toThrow(/AI_GATEWAY_API_KEY/);
    await expect(requireClaude({})).rejects.not.toThrow(/PEY_API_KEY/);

    await expect(requireClaude({ AI_GATEWAY_API_KEY: "gw", ANTHROPIC_API_KEY: "ak", VERCEL_OIDC_TOKEN: "oidc" })).resolves.toEqual({
      via: "gateway",
      auth: "api-key",
      apiKey: "gw",
      model: DEFAULT_GATEWAY_MODEL,
    });

    await expect(requireClaude({ VERCEL_OIDC_TOKEN: "oidc", ANTHROPIC_API_KEY: "ak" })).resolves.toEqual({
      via: "gateway",
      auth: "oidc",
      model: DEFAULT_GATEWAY_MODEL,
    });

    await expect(requireClaude({ ANTHROPIC_API_KEY: "ak" })).resolves.toEqual({
      via: "direct",
      apiKey: "ak",
      model: DEFAULT_DIRECT_MODEL,
    });

    await expect(requireClaude({ AI_GATEWAY_API_KEY: "gw", AI_GATEWAY_MODEL: "anthropic/claude-sonnet-5.5" })).resolves.toMatchObject({
      model: "anthropic/claude-sonnet-5.5",
    });

    await expect(requireClaude({ AI_GATEWAY_API_KEY: "gw", ANTHROPIC_MODEL: "anthropic/claude-sonnet-5" })).resolves.toMatchObject({
      model: "anthropic/claude-sonnet-5",
    });

    await expect(requireClaude({ AI_GATEWAY_API_KEY: "gw", ANTHROPIC_MODEL: "claude-opus-5-5" })).resolves.toMatchObject({
      model: DEFAULT_GATEWAY_MODEL,
    });

    await expect(requireClaude({ ANTHROPIC_API_KEY: "ak", ANTHROPIC_MODEL: "claude-sonnet-5-5" })).resolves.toMatchObject({
      via: "direct",
      model: "claude-sonnet-5-5",
    });

    await expect(requireClaude({ AI_GATEWAY_API_KEY: "gw", ANTHROPIC_MODEL: "claude-sonnet-5-5" })).rejects.toThrow(/AI_GATEWAY_MODEL/);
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
