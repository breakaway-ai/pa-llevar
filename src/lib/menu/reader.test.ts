import { describe, expect, it } from "vitest";
import { menuOutputFormat } from "./reader";

type JsonSchema = {
  type?: string;
  additionalProperties?: boolean;
  required?: string[];
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
};

describe("menuOutputFormat", () => {
  it("matches the JSON Schema the gateway accepts for structured output", () => {
    expect(menuOutputFormat.type).toBe("json_schema");
    const schema = menuOutputFormat.schema as JsonSchema;
    expect(schema).toMatchObject({
      type: "object",
      additionalProperties: false,
      required: ["dishes"],
    });
    const dish = schema.properties?.dishes?.items;
    expect(schema.properties?.dishes?.type).toBe("array");
    expect(dish).toMatchObject({
      type: "object",
      additionalProperties: false,
      required: ["name", "description", "emoji", "category", "price"],
    });
  });
});
