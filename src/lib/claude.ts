import Anthropic from "@anthropic-ai/sdk";
import {
  AI_GATEWAY_BASE_URL,
  currentOidcToken,
  requireClaude,
  type ClaudeRoute,
  type Source,
} from "@/lib/env";

let gatewayClient: { key: string; client: Anthropic } | undefined;
let oidcClient: Anthropic | undefined;
let directClient: { key: string; client: Anthropic } | undefined;

/**
 * Anthropic SDK client for one Claude call.
 * A gateway route sets `baseURL` to AI Gateway and sends the gateway key,
 * or a fresh OIDC token, as `Authorization: Bearer`. Direct mode keeps the
 * SDK's default host (`api.anthropic.com`).
 */
export async function claudeClient(source?: Source): Promise<{ client: Anthropic; model: string }> {
  const route = await requireClaude(source);
  return { client: clientFor(route), model: route.model };
}

function clientFor(route: ClaudeRoute): Anthropic {
  if (route.via === "gateway" && route.auth === "api-key") {
    if (!gatewayClient || gatewayClient.key !== route.apiKey) {
      gatewayClient = {
        key: route.apiKey,
        client: new Anthropic({ apiKey: route.apiKey, baseURL: AI_GATEWAY_BASE_URL }),
      };
    }
    return gatewayClient.client;
  }
  if (route.via === "gateway") {
    // The deployment rotates the OIDC token within the hour. The SDK calls
    // this before every request, so the client itself can stay cached.
    oidcClient ??= new Anthropic({
      apiKey: async () => {
        const token = await currentOidcToken();
        if (!token) {
          throw new Error("Faltan o son inválidas las variables de entorno: VERCEL_OIDC_TOKEN");
        }
        return token;
      },
      baseURL: AI_GATEWAY_BASE_URL,
    });
    return oidcClient;
  }
  if (!directClient || directClient.key !== route.apiKey) {
    directClient = { key: route.apiKey, client: new Anthropic({ apiKey: route.apiKey }) };
  }
  return directClient.client;
}
