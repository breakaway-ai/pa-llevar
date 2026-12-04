import { describe, expect, it } from "vitest";
import { getEnv } from "./env";

const fullEnv = {
  NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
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
  it("lists every missing variable", () => {
    expect(() => getEnv({})).toThrow(/PEY_API_KEY/);
    expect(() => getEnv({})).toThrow(/WHATSAPP_TOKEN/);
  });

  it("parses DEMO_CHARGE_CENTS as a number and defaults the model", () => {
    const e = getEnv({ ...fullEnv, DEMO_CHARGE_CENTS: "1", ANTHROPIC_MODEL: undefined });
    expect(e.DEMO_CHARGE_CENTS).toBe(1);
    expect(e.ANTHROPIC_MODEL).toBe("claude-sonnet-5-5");
  });

  it("leaves DEMO_CHARGE_CENTS undefined when absent or empty", () => {
    expect(getEnv(fullEnv).DEMO_CHARGE_CENTS).toBeUndefined();
    expect(getEnv({ ...fullEnv, DEMO_CHARGE_CENTS: "" }).DEMO_CHARGE_CENTS).toBeUndefined();
  });
});
