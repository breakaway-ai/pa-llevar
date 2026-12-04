import { z } from "zod";

const required = z.string().min(1);

const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: required,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: required,
  SUPABASE_SERVICE_ROLE_KEY: required,
  ANTHROPIC_API_KEY: required,
  ANTHROPIC_MODEL: z.string().min(1).default("claude-sonnet-5-5"),
  PEY_API_KEY: required,
  PEY_WEBHOOK_SECRET: required,
  WHATSAPP_TOKEN: required,
  WHATSAPP_APP_SECRET: required,
  WHATSAPP_VERIFY_TOKEN: required,
  WHATSAPP_GRAPH_VERSION: required,
  APP_URL: required,
  DEMO_CHARGE_CENTS: z.preprocess(
    (v) => (v === undefined || v === "" ? undefined : Number(v)),
    z.number().int().positive().optional(),
  ),
});

export type Env = z.infer<typeof schema>;

export function getEnv(source: Record<string, string | undefined>): Env {
  const cleaned = Object.fromEntries(
    Object.entries(source).filter(([, v]) => v !== undefined && v !== ""),
  );
  const parsed = schema.safeParse(cleaned);
  if (!parsed.success) {
    const names = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
    throw new Error(`Faltan o son inválidas las variables de entorno: ${names.join(", ")}`);
  }
  return parsed.data;
}

let cached: Env | undefined;

/** Lazily validated environment. Server only: never import from client components. */
export const env: Env = new Proxy({} as Env, {
  get(_target, prop: string) {
    cached ??= getEnv(process.env);
    return cached[prop as keyof Env];
  },
});
