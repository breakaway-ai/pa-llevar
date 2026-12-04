import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import type { Database } from "./types";

let client: SupabaseClient<Database> | undefined;

/** Service-role client. Bypasses RLS: server only, never reachable from the browser. */
export function adminDb(): SupabaseClient<Database> {
  if (typeof window !== "undefined") {
    throw new Error("adminDb() solo puede usarse en el servidor");
  }
  client ??= createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
