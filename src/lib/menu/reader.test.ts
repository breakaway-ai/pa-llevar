import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import { createMenuReader } from "./reader";

const dishes = [{ name: "Tinga", description: "De pollo", emoji: "🌮", category: "Guisados", price: 85 }];

function model(json: string) {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: json }],
      finishReason: { unified: "stop", raw: undefined },
      usage: {
        inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
        outputTokens: { total: 5, text: 5, reasoning: undefined },
      },
      warnings: [],
    }),
  });
}

describe("createMenuReader", () => {
  it("sends the photo and asks for the menu schema", async () => {
    const m = model(JSON.stringify({ dishes }));
    const read = createMenuReader(m);
    expect(await read({ base64: "aGk=", mediaType: "image/jpeg" })).toEqual(dishes);

    const call = m.doGenerateCalls[0];
    expect(call.responseFormat).toMatchObject({
      type: "json",
      schema: { type: "object", required: ["dishes"] },
    });
    const user = call.prompt.find((p) => p.role === "user");
    expect(user?.content[0]).toMatchObject({ type: "file", mediaType: "image/jpeg" });
  });

  it("rejects an answer that is not a menu", async () => {
    const read = createMenuReader(model(JSON.stringify({ platillos: [] })));
    await expect(read({ base64: "aGk=", mediaType: "image/png" })).rejects.toThrow();
  });
});
