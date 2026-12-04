"use client";

import { useLiveRefresh } from "./use-live-refresh";

/** Drop into a server page to keep it up to date with a table. Renders nothing. */
export function LiveRefresh(props: { table: "orders" | "messages"; filter: string }) {
  useLiveRefresh(props.table, props.filter);
  return null;
}
