import { env, peyMode } from "@/lib/env";
import { centsToPesos, pesosToCents } from "@/lib/domain/money";

const BASE_URL = "https://api.pey.mx";

/** A hung call must fail well inside the function's time limit. */
const TIMEOUT_MS = 15_000;

/** Shortest expiration pey accepts, in seconds. */
export const CHARGE_TTL_SECONDS = 360;

export class PeyError extends Error {
  readonly status: number;
  readonly type: string;

  constructor(status: number, type: string, message: string) {
    super(message);
    this.name = "PeyError";
    this.status = status;
    this.type = type;
  }
}

/** Keeps a pey failure readable in Vercel without the API key or the full phone. */
function logPeyFailure(method: string, path: string, status: number, type: string, message: string, body?: unknown) {
  const sent =
    body && typeof body === "object"
      ? {
          ...body,
          phoneNumber:
            "phoneNumber" in body && typeof body.phoneNumber === "string"
              ? `***${body.phoneNumber.slice(-4)}`
              : undefined,
          clabe: "clabe" in body ? "[redactada]" : undefined,
        }
      : undefined;
  const safe = message.replace(/Bearer\s+\S+/gi, "Bearer [redactado]").replace(/whsec_\S+/g, "whsec_[redactado]");
  console.error(`[pey] ${method} ${path} falló ${status} ${type}: ${safe}`, sent ?? "");
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.PEY_API_KEY}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  let json: unknown;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = undefined;
  }
  if (!res.ok) {
    const error = (json as { error?: { type?: unknown; message?: unknown } } | undefined)?.error;
    const type = typeof error?.type === "string" ? error.type : "UNKNOWN";
    const message = typeof error?.message === "string" ? error.message : `pey respondió ${res.status}`;
    logPeyFailure(method, path, res.status, type, message, body);
    throw new PeyError(res.status, type, message);
  }
  if (json === undefined) {
    throw new PeyError(res.status, "INVALID_RESPONSE", "pey devolvió una respuesta que no es JSON");
  }
  return json as T;
}

export type ChargeParams = {
  amountCents: number;
  concept: string;
  numRef: string;
  metadata: Record<string, string>;
  /** pey id of the receiver's CLABE. A charge without it would land on the API key's account. */
  bankAccountId: string;
};

function requireBankAccountId(id: string): string {
  const trimmed = id.trim();
  if (!trimmed) throw new PeyError(400, "MISSING_BANK_ACCOUNT", "El cobro necesita bankAccountId");
  return trimmed;
}

/** 1×1 PNG so a mock QR still has an image the order flow can send. */
export const MOCK_QR_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/** Sends a CoDi payment request to the payer's banking app. */
export async function createPush(
  p: ChargeParams & { phone10: string },
): Promise<{ transactionId: string; codiId: string }> {
  const bankAccountId = requireBankAccountId(p.bankAccountId);
  if (peyMode() === "mock") {
    const transactionId = `mock_pn_${crypto.randomUUID()}`;
    return { transactionId, codiId: transactionId };
  }
  const res = await request<{ transactionId: string; codiId: string }>("POST", "/codi/pn", {
    amount: centsToPesos(p.amountCents),
    phoneNumber: p.phone10,
    concept: p.concept,
    expiration: CHARGE_TTL_SECONDS,
    numRef: p.numRef,
    metadata: p.metadata,
    bankAccountId,
  });
  return { transactionId: res.transactionId, codiId: res.codiId };
}

/** Creates a CoDi QR that expires in 6 minutes, with its PNG when pey can render it. */
export async function createQr(
  p: ChargeParams,
): Promise<{ qrId: string; qrImageBase64: string | null; qrString: string }> {
  const bankAccountId = requireBankAccountId(p.bankAccountId);
  if (peyMode() === "mock") {
    return { qrId: `mock_qr_${crypto.randomUUID()}`, qrImageBase64: MOCK_QR_PNG_BASE64, qrString: "mock-codi-qr" };
  }
  const res = await request<{ id: string; qrString: string; qrImage?: string | null }>("POST", "/codi/qr", {
    amount: centsToPesos(p.amountCents),
    concept: p.concept,
    expiration: CHARGE_TTL_SECONDS,
    numRef: p.numRef,
    generateImage: true,
    metadata: p.metadata,
    bankAccountId,
  });
  return { qrId: res.id, qrImageBase64: res.qrImage ?? null, qrString: res.qrString };
}

export async function getTransaction(id: string): Promise<{ status: "PENDING" | "PAID"; amountCents: number }> {
  if (peyMode() === "mock") return { status: "PENDING", amountCents: 0 };
  const res = await request<{ status: "PENDING" | "PAID"; amount: number }>(
    "GET",
    `/transaction/${encodeURIComponent(id)}`,
  );
  return { status: res.status, amountCents: pesosToCents(res.amount) };
}

export type BankAccount = {
  id: string;
  codiStatus: "PENDING" | "PROCESSING" | "ACTIVE" | "ERROR";
  errorMessage?: string;
};

function readCodiStatus(value: unknown): BankAccount["codiStatus"] {
  if (value === "PENDING" || value === "PROCESSING" || value === "ACTIVE" || value === "ERROR") return value;
  throw new PeyError(502, "INVALID_RESPONSE", "pey devolvió un estado de CLABE desconocido");
}

function readAccount(json: { id?: unknown; codiStatus?: unknown; errorMessage?: unknown }, fallbackId?: string): BankAccount {
  const id = typeof json.id === "string" && json.id ? json.id : fallbackId;
  if (!id) throw new PeyError(502, "INVALID_RESPONSE", "pey devolvió una cuenta sin id");
  const errorMessage = typeof json.errorMessage === "string" ? json.errorMessage : undefined;
  return { id, codiStatus: readCodiStatus(json.codiStatus), ...(errorMessage ? { errorMessage } : {}) };
}

/**
 * Registers the fonda's CLABE with pey (`POST /bank-account`). The caller stores
 * the id, the last 4 and the holder name, never the full CLABE.
 */
export async function createBankAccount(input: { alias: string; name: string; clabe: string }): Promise<BankAccount> {
  if (peyMode() === "mock") {
    return { id: `mock_ba_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`, codiStatus: "ACTIVE" };
  }
  const res = await request<{ id?: unknown; codiStatus?: unknown; errorMessage?: unknown }>("POST", "/bank-account", {
    alias: input.alias,
    name: input.name,
    clabe: input.clabe,
    entity: "PERSON",
  });
  return readAccount(res);
}

/** Current CoDi registration of a bank account (`GET /bank-account/{id}`). Does not return the CLABE. */
export async function getBankAccount(id: string): Promise<BankAccount> {
  if (peyMode() === "mock") return { id, codiStatus: "ACTIVE" };
  const res = await request<{ id?: unknown; codiStatus?: unknown; errorMessage?: unknown; clabe?: unknown }>(
    "GET",
    `/bank-account/${encodeURIComponent(id)}`,
  );
  return readAccount(res, id);
}
