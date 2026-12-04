import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { tokenEncryptionKey } from "@/lib/env";

const VERSION = "v1";

function keyMaterial(source?: Record<string, string | undefined>): Buffer {
  return createHash("sha256").update(tokenEncryptionKey(source ?? process.env)).digest();
}

/** AES-256-GCM. The stored string never contains the token. */
export function encryptSecret(plain: string, source?: Record<string, string | undefined>): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyMaterial(source), iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64url"), tag.toString("base64url"), ciphertext.toString("base64url")].join(".");
}

export function decryptSecret(stored: string, source?: Record<string, string | undefined>): string {
  const [version, iv, tag, ciphertext] = stored.split(".");
  if (version !== VERSION || !iv || !tag || !ciphertext) {
    throw new Error("El token guardado no se puede leer");
  }
  const decipher = createDecipheriv("aes-256-gcm", keyMaterial(source), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
}
