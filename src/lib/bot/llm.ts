import Anthropic from "@anthropic-ai/sdk";
import { env } from "@/lib/env";
import type { LlmClient } from "./agent";

let client: Anthropic | undefined;

/** The LlmClient backed by the Claude API. */
export function claudeLlm(): LlmClient {
  return {
    async create({ system, tools, messages }) {
      client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
      const response = await client.beta.messages.create({
        model: env.ANTHROPIC_MODEL,
        max_tokens: 4000,
        // A WhatsApp reply should arrive in seconds; taking an order is not deep reasoning.
        output_config: { effort: "low" },
        // If the model declines a message, the API retries it on a fallback model in the same call.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        // Tools and system prompt are identical for every customer of the day, so they cache.
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        tools,
        messages,
      });
      if (response.stop_reason === "max_tokens") {
        throw new Error("La respuesta del modelo se cortó por max_tokens");
      }
      return {
        stop_reason: response.stop_reason,
        // Response blocks are valid request blocks; they go back unchanged on the next round.
        content: response.content as Anthropic.Beta.BetaContentBlockParam[],
      };
    },
  };
}
