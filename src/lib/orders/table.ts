/** Upper bound stored on the fonda and accepted by the settings form. */
export const MAX_TABLES = 200;

export type TableProblem = "not_a_number" | "out_of_range";

/**
 * A mesa order's table. With no configured count, any label is kept (the fonda
 * has not said how many tables it has). With a count, only 1..count is valid.
 */
export function validateTableLabel(
  raw: string,
  tableCount: number | null | undefined,
): { ok: true; label: string } | { ok: false; problem: TableProblem } {
  const label = raw.trim();
  if (!label) return { ok: false, problem: "not_a_number" };
  if (tableCount == null) return { ok: true, label };
  if (!Number.isInteger(tableCount) || tableCount < 1) return { ok: true, label };
  if (!/^\d{1,3}$/.test(label)) return { ok: false, problem: "not_a_number" };
  const n = Number(label);
  if (n < 1 || n > tableCount) return { ok: false, problem: "out_of_range" };
  return { ok: true, label: String(n) };
}
