// Dummy values so modules that read `env` can load in tests. Never real credentials.
const defaults: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL: "http://localhost:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
  ANTHROPIC_API_KEY: "test-anthropic-key",
  PEY_API_KEY: "test-pey-key",
  PEY_WEBHOOK_SECRET: "whsec_dGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQtMDAwMQ==",
  WHATSAPP_TOKEN: "test-whatsapp-token",
  WHATSAPP_APP_SECRET: "test-whatsapp-app-secret",
  WHATSAPP_VERIFY_TOKEN: "test-verify-token",
  WHATSAPP_GRAPH_VERSION: "v25.0",
  APP_URL: "http://localhost:3000",
};

for (const [key, value] of Object.entries(defaults)) {
  process.env[key] ??= value;
}
