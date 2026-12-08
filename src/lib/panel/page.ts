export const LIST_PAGE_SIZE = 20;
export const CUSTOMER_PAGE_SIZE = 10;
export const ORDER_PAGE_SIZE = 10;
export const THREAD_PAGE_SIZE = 40;

export type Page<T> = { items: T[]; page: number; pages: number; total: number };

/** Page numbers from the query string. Anything else is the first page. */
export function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return 1;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 10_000) return 1;
  return n;
}

export function pageCount(total: number, pageSize: number): number {
  if (total <= 0) return 1;
  return Math.ceil(total / pageSize);
}

export function clampPage(page: number, total: number, pageSize: number): number {
  return Math.min(Math.max(page, 1), pageCount(total, pageSize));
}

/** Inclusive range for a Supabase `.range()` call. */
export function pageRange(page: number, pageSize: number): { from: number; to: number } {
  const from = (page - 1) * pageSize;
  return { from, to: from + pageSize - 1 };
}

export function emptyPage<T>(): Page<T> {
  return { items: [], page: 1, pages: 1, total: 0 };
}

/** ISO timestamp from `?antes=`, or undefined when the value is not a date. */
export function parseInstant(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || raw.length > 40) return undefined;
  const time = Date.parse(raw);
  if (Number.isNaN(time)) return undefined;
  return new Date(time).toISOString();
}
