import { adminDb } from "@/lib/db/admin";
import type { CodiStatus } from "@/lib/db/types";
import { peyMode } from "@/lib/env";
import { getBankAccount, type BankAccount } from "./client";

/** Ajustes polls pey at most this often for a CLABE that is not ACTIVE yet. */
export const CLABE_REFRESH_MS = 10 * 60 * 1000;

export type ClabeView = {
  peyBankAccountId: string | null;
  clabeLast4: string | null;
  accountHolderName: string | null;
  codiStatus: CodiStatus | null;
  codiError: string | null;
  codiCheckedAt: string | null;
};

export type AwaitingClabe = { id: string; peyBankAccountId: string };

export type ClabeStore = {
  listAwaiting(): Promise<AwaitingClabe[]>;
  save(id: string, patch: { codiStatus: CodiStatus; codiError: string | null; checkedAt: Date }): Promise<void>;
};

/** A short note for the owner. Strips long digit runs so a CLABE cannot land in the panel. */
export function publicCodiError(message: string | undefined): string {
  const text = message?.replace(/\d{8,}/g, "…").trim();
  if (!text || text.length > 240) return "Banxico no pudo activar esta CLABE. Revísala y regístrala otra vez.";
  return text;
}

/**
 * Whether opening Ajustes should ask pey. Active accounts and mock ids are skipped.
 * A missing or stale `codi_checked_at` is due.
 */
export function clabeCheckDue(
  view: Pick<ClabeView, "peyBankAccountId" | "codiStatus" | "codiCheckedAt">,
  now = Date.now(),
): boolean {
  if (peyMode() !== "live") return false;
  if (!view.peyBankAccountId || view.peyBankAccountId.startsWith("mock_")) return false;
  if (view.codiStatus === "ACTIVE") return false;
  if (!view.codiCheckedAt) return true;
  const at = new Date(view.codiCheckedAt).getTime();
  if (Number.isNaN(at)) return true;
  return now - at >= CLABE_REFRESH_MS;
}

function statusOf(account: BankAccount): CodiStatus {
  return account.codiStatus;
}

/** Asks pey once for this fonda when the last check is older than the throttle. */
export async function refreshRestaurantClabe(restaurantId: string, view: ClabeView): Promise<ClabeView> {
  if (!clabeCheckDue(view) || !view.peyBankAccountId) return view;
  const checkedAt = new Date();
  try {
    const account = await getBankAccount(view.peyBankAccountId);
    const codiStatus = statusOf(account);
    const next: ClabeView = {
      ...view,
      codiStatus,
      codiError: codiStatus === "ERROR" ? publicCodiError(account.errorMessage) : null,
      codiCheckedAt: checkedAt.toISOString(),
    };
    await writeClabe(restaurantId, next, checkedAt);
    return next;
  } catch (error) {
    console.error(`[pey] no se pudo consultar la CLABE del restaurante ${restaurantId}`, error);
    await adminDb().from("restaurants").update({ codi_checked_at: checkedAt.toISOString() }).eq("id", restaurantId);
    return { ...view, codiCheckedAt: checkedAt.toISOString() };
  }
}

async function writeClabe(restaurantId: string, view: ClabeView, checkedAt: Date): Promise<void> {
  const { error } = await adminDb()
    .from("restaurants")
    .update({
      codi_status: view.codiStatus,
      codi_error: view.codiError,
      codi_checked_at: checkedAt.toISOString(),
    })
    .eq("id", restaurantId);
  if (error) throw new Error(`No se pudo guardar el estado de la CLABE: ${error.message}`);
}

/** Polls pey for every fonda whose CLABE is registered and not ACTIVE. A no-op in mock mode. */
export async function syncClabeStatuses(
  store?: ClabeStore,
): Promise<{ checked: number; activated: number; errored: number }> {
  if (peyMode() === "mock") return { checked: 0, activated: 0, errored: 0 };
  const source = store ?? supabaseClabeStore();
  const waiting = (await source.listAwaiting()).filter((row) => !row.peyBankAccountId.startsWith("mock_"));
  let activated = 0;
  let errored = 0;
  for (const row of waiting) {
    try {
      const account = await getBankAccount(row.peyBankAccountId);
      const codiStatus = statusOf(account);
      await source.save(row.id, {
        codiStatus,
        codiError: codiStatus === "ERROR" ? publicCodiError(account.errorMessage) : null,
        checkedAt: new Date(),
      });
      if (codiStatus === "ACTIVE") activated += 1;
      if (codiStatus === "ERROR") errored += 1;
    } catch (error) {
      console.error(`[pey] no se pudo consultar la CLABE del restaurante ${row.id}`, error);
    }
  }
  return { checked: waiting.length, activated, errored };
}

function supabaseClabeStore(): ClabeStore {
  const db = adminDb();
  return {
    async listAwaiting() {
      const { data, error } = await db
        .from("restaurants")
        .select("id, pey_bank_account_id, codi_status")
        .not("pey_bank_account_id", "is", null)
        .or("codi_status.is.null,codi_status.neq.ACTIVE");
      if (error) throw new Error(`No se pudieron leer las CLABE pendientes: ${error.message}`);
      return data.flatMap((row) =>
        row.pey_bank_account_id ? [{ id: row.id, peyBankAccountId: row.pey_bank_account_id }] : [],
      );
    },
    async save(id, patch) {
      const { error } = await db
        .from("restaurants")
        .update({
          codi_status: patch.codiStatus,
          codi_error: patch.codiError,
          codi_checked_at: patch.checkedAt.toISOString(),
        })
        .eq("id", id);
      if (error) throw new Error(`No se pudo guardar el estado de la CLABE: ${error.message}`);
    },
  };
}
