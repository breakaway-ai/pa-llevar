export class MetaError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "MetaError";
    this.status = status;
  }
}

type FetchLike = typeof fetch;

export type GraphConfig = { appId: string; appSecret: string; graphVersion: string };

export type PhoneNumber = { id: string; displayPhone: string | null };

function graphId(id: string, label: string): string {
  if (!/^[0-9]+$/.test(id)) throw new MetaError(400, `${label} inválido`);
  return id;
}

async function readGraph(res: Response): Promise<Record<string, unknown>> {
  const json = (await res.json().catch(() => undefined)) as { error?: { message?: unknown } } | undefined;
  if (!res.ok) {
    const detail = json?.error?.message;
    throw new MetaError(res.status, typeof detail === "string" ? detail : `Meta respondió ${res.status}`);
  }
  return (json ?? {}) as Record<string, unknown>;
}

/** Exchanges the Embedded Signup code for a business token. The code is single-use. */
export async function exchangeEmbeddedSignupCode(
  code: string,
  config: GraphConfig,
  fetchImpl: FetchLike = fetch,
): Promise<{ accessToken: string }> {
  const url = new URL(`https://graph.facebook.com/${config.graphVersion}/oauth/access_token`);
  url.searchParams.set("client_id", config.appId);
  url.searchParams.set("client_secret", config.appSecret);
  url.searchParams.set("code", code);
  const res = await fetchImpl(url, { method: "GET", cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const json = await readGraph(res);
  if (typeof json.access_token !== "string" || !json.access_token) {
    throw new MetaError(502, "Meta no devolvió el token");
  }
  return { accessToken: json.access_token };
}

/** WABA id from the token, when the browser never received the session message. */
export async function wabaIdFromToken(
  token: string,
  config: GraphConfig,
  fetchImpl: FetchLike = fetch,
): Promise<string | null> {
  const url = new URL(`https://graph.facebook.com/${config.graphVersion}/debug_token`);
  url.searchParams.set("input_token", token);
  url.searchParams.set("access_token", `${config.appId}|${config.appSecret}`);
  const res = await fetchImpl(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const json = await readGraph(res);
  const data = json.data as { granular_scopes?: { scope?: string; target_ids?: string[] }[] } | undefined;
  for (const scope of data?.granular_scopes ?? []) {
    if (scope.scope !== "whatsapp_business_management" && scope.scope !== "whatsapp_business_messaging") continue;
    const id = scope.target_ids?.find((value) => /^[0-9]+$/.test(value));
    if (id) return id;
  }
  return null;
}

export async function listPhoneNumbers(
  wabaId: string,
  token: string,
  graphVersion: string,
  fetchImpl: FetchLike = fetch,
): Promise<PhoneNumber[]> {
  const url = new URL(`https://graph.facebook.com/${graphVersion}/${graphId(wabaId, "WABA")}/phone_numbers`);
  url.searchParams.set("fields", "id,display_phone_number,verified_name");
  const res = await fetchImpl(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const json = await readGraph(res);
  const rows = Array.isArray(json.data) ? json.data : [];
  return rows.flatMap((row) => {
    const item = row as { id?: unknown; display_phone_number?: unknown };
    if (typeof item.id !== "string") return [];
    return [{ id: item.id, displayPhone: typeof item.display_phone_number === "string" ? item.display_phone_number : null }];
  });
}

/**
 * Subscribes the app to this WABA and points its webhooks at our URL.
 * The app-level callback (POST /{app-id}/subscriptions) is never touched, and
 * the number is not registered: coexistence leaves it on the WhatsApp Business app.
 * smb_message_echoes is delivered because that field is enabled on the app; this
 * call is what attaches the WABA, including the coexistence echoes.
 */
export async function subscribeWabaWebhook(
  args: {
    wabaId: string;
    token: string;
    graphVersion: string;
    callbackUrl: string;
    verifyToken: string;
  },
  fetchImpl: FetchLike = fetch,
): Promise<void> {
  const url = `https://graph.facebook.com/${args.graphVersion}/${graphId(args.wabaId, "WABA")}/subscribed_apps`;
  const headers = { Authorization: `Bearer ${args.token}`, "Content-Type": "application/json" };
  const subscribe = await fetchImpl(url, {
    method: "POST",
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  await readGraph(subscribe);
  const override = await fetchImpl(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ override_callback_uri: args.callbackUrl, verify_token: args.verifyToken }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  await readGraph(override);
}

/**
 * Removes this app from one WABA. The phone stays registered on WhatsApp
 * Business, and the app-level webhook is never touched.
 */
export async function unsubscribeWabaApp(
  args: { wabaId: string; token: string; graphVersion: string },
  fetchImpl: FetchLike = fetch,
): Promise<void> {
  const url = `https://graph.facebook.com/${args.graphVersion}/${graphId(args.wabaId, "WABA")}/subscribed_apps`;
  const res = await fetchImpl(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${args.token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  await readGraph(res);
}

/** Meta already dropped the subscription, so a second disconnect can finish locally. */
export function subscriptionAlreadyGone(message: string): boolean {
  return /not subscribed|is not subscribed|isn't subscribed|no subscription/i.test(message);
}
