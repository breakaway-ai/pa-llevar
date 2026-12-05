import { describe, expect, it } from "vitest";
import { AI_GATEWAY_BASE_URL, DEFAULT_GATEWAY_MODEL } from "./env";
import { claudeClient } from "./claude";

describe("claudeClient", () => {
  it("points the Anthropic SDK at AI Gateway when the gateway key is set", async () => {
    const { client, model } = await claudeClient({ AI_GATEWAY_API_KEY: "gw" });
    expect(model).toBe(DEFAULT_GATEWAY_MODEL);
    expect(client.baseURL).toBe(AI_GATEWAY_BASE_URL);
  });

  it("uses the gateway for an OIDC token and keeps the direct host as fallback", async () => {
    const oidc = await claudeClient({ VERCEL_OIDC_TOKEN: "oidc" });
    expect(oidc.model).toBe(DEFAULT_GATEWAY_MODEL);
    expect(oidc.client.baseURL).toBe(AI_GATEWAY_BASE_URL);

    const direct = await claudeClient({ ANTHROPIC_API_KEY: "ak", ANTHROPIC_MODEL: "claude-sonnet-5-5" });
    expect(direct.model).toBe("claude-sonnet-5-5");
    expect(direct.client.baseURL).toBe("https://api.anthropic.com");
  });
});
