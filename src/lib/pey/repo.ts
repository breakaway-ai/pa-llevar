import { adminDb } from "@/lib/db/admin";
import type { ChargeRow } from "@/lib/db/types";
import type { PeyCharge, PeyRepo } from "./webhook";

const UNIQUE_VIOLATION = "23505";
const CHARGE_COLUMNS = "id, kind, status, amount_cents, pey_transaction_id, pey_qr_id";

type ChargeColumns = Pick<
  ChargeRow,
  "id" | "kind" | "status" | "amount_cents" | "pey_transaction_id" | "pey_qr_id"
>;

function toCharge(row: ChargeColumns | null): PeyCharge | null {
  if (!row) return null;
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    amountCents: row.amount_cents,
    transactionId: row.pey_transaction_id,
    qrId: row.pey_qr_id,
  };
}

/** Supabase-backed storage for the pey webhook. */
export function supabasePeyRepo(): PeyRepo {
  const db = adminDb();
  return {
    async recordEvent(e) {
      const { error } = await db
        .from("pey_events")
        .insert({ webhook_id: e.webhookId, type: e.type, payload: (e.raw ?? {}) as never });
      if (!error) return true;
      if (error.code === UNIQUE_VIOLATION) return false;
      throw new Error(`No se pudo guardar el aviso de pey: ${error.message}`);
    },
    async forgetEvent(webhookId) {
      const { error } = await db.from("pey_events").delete().eq("webhook_id", webhookId);
      if (error) throw new Error(`No se pudo borrar el aviso de pey: ${error.message}`);
    },
    async noteEvent(webhookId, note) {
      const { error } = await db.from("pey_events").update({ note }).eq("webhook_id", webhookId);
      if (error) throw new Error(`No se pudo anotar el aviso de pey: ${error.message}`);
    },
    async findChargeByTransaction(transactionId) {
      const { data, error } = await db
        .from("charges")
        .select(CHARGE_COLUMNS)
        .eq("pey_transaction_id", transactionId)
        .maybeSingle();
      if (error) throw new Error(`No se pudo buscar el cobro: ${error.message}`);
      return toCharge(data);
    },
    async findChargeByQr(qrId) {
      const { data, error } = await db.from("charges").select(CHARGE_COLUMNS).eq("pey_qr_id", qrId).maybeSingle();
      if (error) throw new Error(`No se pudo buscar el cobro: ${error.message}`);
      return toCharge(data);
    },
  };
}
