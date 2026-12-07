import { z } from "zod";

/**
 * Supabase is required for the app to boot. Claude, pey and WhatsApp are
 * checked only when that feature runs, so a missing key does not take down
 * the panel, the landing page or an unrelated route.
 *
 * Claude prefers Vercel AI Gateway. Direct Anthropic is the fallback when
 * neither a gateway key nor a Vercel OIDC token is available.
 */

/** Anthropic Messages-compatible base URL. Do not append `/v1`; the SDK does. */
export const AI_GATEWAY_BASE_URL = "https://ai-gateway.vercel.sh";

/**
 * Gateway id for the repo's Claude, from `GET https://ai-gateway.vercel.sh/v1/models`.
 * Equivalent of the direct id `claude-opus-5-5`. Vision and structured output.
 */
export const DEFAULT_GATEWAY_MODEL = "anthropic/claude-opus-5.5";

/** Direct Anthropic Messages id. Not a gateway slug: the version uses a hyphen. */
export const DEFAULT_DIRECT_MODEL = "claude-opus-5-5";

const required = z.string().min(1);

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: required,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: required,
  SUPABASE_SERVICE_ROLE_KEY: required,
  AI_GATEWAY_API_KEY: z.string().min(1).optional(),
  AI_GATEWAY_MODEL: z.string().min(1).default(DEFAULT_GATEWAY_MODEL),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  ANTHROPIC_MODEL: z.string().min(1).default(DEFAULT_DIRECT_MODEL),
  PEY_API_KEY: z.string().min(1).optional(),
  PEY_WEBHOOK_SECRET: z.string().min(1).optional(),
  PEY_MODE: z.enum(["live", "mock"]).default("live"),
  WHATSAPP_TOKEN: z.string().min(1).optional(),
  WHATSAPP_APP_SECRET: z.string().min(1).optional(),
  WHATSAPP_VERIFY_TOKEN: z.string().min(1).optional(),
  WHATSAPP_GRAPH_VERSION: z.string().min(1).default("v25.0"),
  APP_URL: z.string().min(1).optional(),
  DEMO_CHARGE_CENTS: z.preprocess(
    (v) => (v === undefined || v === "" ? undefined : Number(v)),
    z.number().int().positive().optional(),
  ),
  META_APP_ID: z.string().min(1).optional(),
  META_APP_SECRET: z.string().min(1).optional(),
  META_EMBEDDED_SIGNUP_CONFIG_ID: z.string().min(1).optional(),
  TOKEN_ENCRYPTION_KEY: z.string().min(1).optional(),
  BOT_PAUSE_MINUTES: z.preprocess(
    (v) => (v === undefined || v === "" ? undefined : Number(v)),
    z.number().int().positive().default(30),
  ),
});

export type ParsedEnv = z.infer<typeof schema>;

/** Secrets the running feature needs. The proxy throws instead of returning undefined. */
export type Env = {
  NEXT_PUBLIC_SUPABASE_URL: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  ANTHROPIC_API_KEY: string;
  ANTHROPIC_MODEL: string;
  PEY_API_KEY: string;
  PEY_WEBHOOK_SECRET: string;
  PEY_MODE: "live" | "mock";
  WHATSAPP_TOKEN: string;
  WHATSAPP_APP_SECRET: string;
  WHATSAPP_VERIFY_TOKEN: string;
  WHATSAPP_GRAPH_VERSION: string;
  APP_URL: string;
  DEMO_CHARGE_CENTS?: number;
};

export type Source = Record<string, string | undefined>;

function cleaned(source: Source): Record<string, string> {
  return Object.fromEntries(Object.entries(source).filter((entry): entry is [string, string] => !!entry[1]));
}

export function getEnv(source: Source): ParsedEnv {
  const parsed = schema.safeParse(cleaned(source));
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
    throw new Error(`Faltan o son inválidas las variables de entorno: ${names.join(", ")}`);
  }
  return parsed.data;
}

function present(source: Source, key: string): string | undefined {
  const value = source[key];
  return value ? value : undefined;
}

function requireKeys(source: Source, keys: string[]): Record<string, string> {
  const missing = keys.filter((key) => !present(source, key));
  if (missing.length > 0) {
    throw new Error(`Faltan o son inválidas las variables de entorno: ${missing.join(", ")}`);
  }
  return Object.fromEntries(keys.map((key) => [key, present(source, key)!]));
}

export function peyMode(source: Source = process.env): "live" | "mock" {
  const value = present(source, "PEY_MODE") ?? "live";
  if (value !== "live" && value !== "mock") {
    throw new Error("Faltan o son inválidas las variables de entorno: PEY_MODE");
  }
  return value;
}

export function requireSupabase(source: Source = process.env) {
  const keys = requireKeys(source, [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
  ]);
  return {
    url: keys.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: keys.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    serviceRoleKey: keys.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export function requireAnthropic(source: Source = process.env): { apiKey: string; model: string } {
  return {
    apiKey: requireKeys(source, ["ANTHROPIC_API_KEY"]).ANTHROPIC_API_KEY,
    model: directModel(source),
  };
}

export type ClaudeRoute =
  | { via: "gateway"; auth: "api-key"; apiKey: string; model: string }
  | { via: "gateway"; auth: "oidc"; model: string }
  | { via: "direct"; apiKey: string; model: string };

/**
 * Credential for a Claude call. Gateway key, then Vercel OIDC, then the
 * direct Anthropic key. The model id depends on which route wins.
 */
export async function requireClaude(source: Source = process.env): Promise<ClaudeRoute> {
  const gatewayKey = present(source, "AI_GATEWAY_API_KEY");
  if (gatewayKey) {
    return { via: "gateway", auth: "api-key", apiKey: gatewayKey, model: gatewayModel(source) };
  }
  if (await oidcAvailable(source)) {
    return { via: "gateway", auth: "oidc", model: gatewayModel(source) };
  }
  const anthropicKey = present(source, "ANTHROPIC_API_KEY");
  if (anthropicKey) {
    return { via: "direct", apiKey: anthropicKey, model: directModel(source) };
  }
  throw new Error(
    "Faltan o son inválidas las variables de entorno: AI_GATEWAY_API_KEY, VERCEL_OIDC_TOKEN, ANTHROPIC_API_KEY",
  );
}

/**
 * Model id for the WhatsApp bot. The bot runs on the AI SDK with AI Gateway as its only
 * provider, so it needs a gateway key or Vercel OIDC; the direct Anthropic key does not work.
 */
export async function requireBotModel(source: Source = process.env): Promise<string> {
  const route = await requireClaude(source);
  if (route.via !== "gateway") {
    throw new Error("Faltan o son inválidas las variables de entorno: AI_GATEWAY_API_KEY, VERCEL_OIDC_TOKEN");
  }
  return route.model;
}

/** Fresh OIDC token for the process. Empty when this runtime has none. */
export async function currentOidcToken(): Promise<string | undefined> {
  return readOidcToken(process.env);
}

function gatewayModel(source: Source): string {
  const explicit = present(source, "AI_GATEWAY_MODEL");
  if (explicit) return explicit;
  const anthropic = present(source, "ANTHROPIC_MODEL");
  if (!anthropic || anthropic === DEFAULT_DIRECT_MODEL) return DEFAULT_GATEWAY_MODEL;
  if (anthropic.includes("/")) return anthropic;
  throw new Error("Faltan o son inválidas las variables de entorno: AI_GATEWAY_MODEL");
}

function directModel(source: Source): string {
  const anthropic = present(source, "ANTHROPIC_MODEL");
  if (anthropic && !anthropic.includes("/")) return anthropic;
  return DEFAULT_DIRECT_MODEL;
}

/**
 * OIDC is viable when the caller passed `VERCEL_OIDC_TOKEN`, or when this
 * process is a Vercel deployment / a linked project whose token
 * `getVercelOidcToken()` can read (request header, then the env var).
 */
async function oidcAvailable(source: Source): Promise<boolean> {
  return !!(await readOidcToken(source));
}

async function readOidcToken(source: Source): Promise<string | undefined> {
  if (source !== process.env) return present(source, "VERCEL_OIDC_TOKEN");
  const hinted = present(source, "VERCEL_OIDC_TOKEN") || present(source, "VERCEL");
  if (!hinted) return undefined;
  try {
    const { getVercelOidcToken } = await import("@vercel/oidc");
    const token = await getVercelOidcToken();
    return token || undefined;
  } catch {
    return present(source, "VERCEL_OIDC_TOKEN");
  }
}

/** Live charges call the pey API. Mock mode never reads this. */
export function requirePeyApiKey(source: Source = process.env): string {
  return requireKeys(source, ["PEY_API_KEY"]).PEY_API_KEY;
}

/** Both live webhooks and the mock signer use this secret. */
export function requirePeyWebhookSecret(source: Source = process.env): string {
  return requireKeys(source, ["PEY_WEBHOOK_SECRET"]).PEY_WEBHOOK_SECRET;
}

export function requireWhatsAppToken(source: Source = process.env): string {
  return requireKeys(source, ["WHATSAPP_TOKEN"]).WHATSAPP_TOKEN;
}

export function requireWhatsAppVerifyToken(source: Source = process.env): string {
  return requireKeys(source, ["WHATSAPP_VERIFY_TOKEN"]).WHATSAPP_VERIFY_TOKEN;
}

export function whatsAppGraphVersion(source: Source = process.env): string {
  return present(source, "WHATSAPP_GRAPH_VERSION") ?? "v25.0";
}

export function requireAppUrl(source: Source = process.env): string {
  return requireKeys(source, ["APP_URL"]).APP_URL.replace(/\/$/, "");
}

/**
 * Meta signs every webhook with the app secret. The legacy name and the new
 * one are the same value; either is enough, and they must match when both are set.
 */
export function metaAppSecret(source: Source = process.env): string {
  const meta = present(source, "META_APP_SECRET");
  const legacy = present(source, "WHATSAPP_APP_SECRET");
  if (meta && legacy && meta !== legacy) {
    throw new Error("META_APP_SECRET y WHATSAPP_APP_SECRET no coinciden; son el mismo secreto de la app de Meta");
  }
  if (!meta && !legacy) {
    throw new Error("Faltan o son inválidas las variables de entorno: META_APP_SECRET");
  }
  return meta ?? legacy!;
}

/** Names still missing before a restaurant can connect its own WhatsApp number. */
export function missingMetaSignup(source: Source = process.env): string[] {
  const missing: string[] = [];
  if (!present(source, "META_APP_ID")) missing.push("META_APP_ID");
  if (!present(source, "META_APP_SECRET") && !present(source, "WHATSAPP_APP_SECRET")) missing.push("META_APP_SECRET");
  if (!present(source, "META_EMBEDDED_SIGNUP_CONFIG_ID")) missing.push("META_EMBEDDED_SIGNUP_CONFIG_ID");
  if (!present(source, "WHATSAPP_VERIFY_TOKEN")) missing.push("WHATSAPP_VERIFY_TOKEN");
  if (!present(source, "APP_URL")) missing.push("APP_URL");
  return missing;
}

export function requireMetaSignup(source: Source = process.env): {
  appId: string;
  appSecret: string;
  configId: string;
  graphVersion: string;
  verifyToken: string;
  appUrl: string;
} {
  const missing = missingMetaSignup(source);
  if (missing.length > 0) {
    throw new Error(`Faltan o son inválidas las variables de entorno: ${missing.join(", ")}`);
  }
  return {
    appId: present(source, "META_APP_ID")!,
    appSecret: metaAppSecret(source),
    configId: present(source, "META_EMBEDDED_SIGNUP_CONFIG_ID")!,
    graphVersion: whatsAppGraphVersion(source),
    verifyToken: present(source, "WHATSAPP_VERIFY_TOKEN")!,
    appUrl: requireAppUrl(source),
  };
}

/** AES key for WhatsApp tokens. A dedicated key survives rotating the Meta secret. */
export function tokenEncryptionKey(source: Source = process.env): string {
  const dedicated = present(source, "TOKEN_ENCRYPTION_KEY");
  if (dedicated) return dedicated;
  const meta = present(source, "META_APP_SECRET");
  if (meta) return meta;
  throw new Error("Faltan o son inválidas las variables de entorno: TOKEN_ENCRYPTION_KEY");
}

export function botPauseMinutes(source: Source = process.env): number {
  const raw = present(source, "BOT_PAUSE_MINUTES");
  if (!raw) return 30;
  const minutes = Number(raw);
  if (!Number.isInteger(minutes) || minutes <= 0) {
    throw new Error("Faltan o son inválidas las variables de entorno: BOT_PAUSE_MINUTES");
  }
  return minutes;
}

function read(prop: keyof Env): Env[keyof Env] {
  switch (prop) {
    case "NEXT_PUBLIC_SUPABASE_URL":
      return requireSupabase().url;
    case "NEXT_PUBLIC_SUPABASE_ANON_KEY":
      return requireSupabase().anonKey;
    case "SUPABASE_SERVICE_ROLE_KEY":
      return requireSupabase().serviceRoleKey;
    case "ANTHROPIC_API_KEY":
      return requireAnthropic().apiKey;
    case "ANTHROPIC_MODEL":
      return directModel(process.env);
    case "PEY_API_KEY":
      return requirePeyApiKey();
    case "PEY_WEBHOOK_SECRET":
      return requirePeyWebhookSecret();
    case "PEY_MODE":
      return peyMode();
    case "WHATSAPP_TOKEN":
      return requireWhatsAppToken();
    case "WHATSAPP_APP_SECRET":
      return metaAppSecret();
    case "WHATSAPP_VERIFY_TOKEN":
      return requireWhatsAppVerifyToken();
    case "WHATSAPP_GRAPH_VERSION":
      return whatsAppGraphVersion();
    case "APP_URL":
      return requireAppUrl();
    case "DEMO_CHARGE_CENTS":
      return getEnv(process.env).DEMO_CHARGE_CENTS;
    default:
      return undefined;
  }
}

/** Lazily validated environment. Server only: never import from client components. */
export const env: Env = new Proxy({} as Env, {
  get(_target, prop: string) {
    return read(prop as keyof Env);
  },
});
