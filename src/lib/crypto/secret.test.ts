import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "./secret";

const source = { TOKEN_ENCRYPTION_KEY: "test-token-key" };

describe("secret box", () => {
  it("round-trips a token and does not store it in the clear", () => {
    const token = "EAA-secret-whatsapp-token";
    const stored = encryptSecret(token, source);
    expect(stored.startsWith("v1.")).toBe(true);
    expect(stored).not.toContain(token);
    expect(decryptSecret(stored, source)).toBe(token);
  });

  it("refuses a ciphertext from another key", () => {
    const stored = encryptSecret("token", source);
    expect(() => decryptSecret(stored, { TOKEN_ENCRYPTION_KEY: "other" })).toThrow();
  });

  it("refuses a truncated value", () => {
    expect(() => decryptSecret("nope", source)).toThrow(/no se puede leer/);
  });
});
