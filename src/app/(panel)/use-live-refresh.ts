"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { browserDb } from "@/lib/db/client";

/**
 * Re-renders the current page with fresh server data whenever a row of `table`
 * matching `filter` changes. Row level security limits the events to the owner's
 * restaurant.
 */
export function useLiveRefresh(table: "orders" | "messages", filter: string) {
  const router = useRouter();
  useEffect(() => {
    const supabase = browserDb();
    const channel = supabase
      .channel(`panel:${table}:${filter}`)
      .on("postgres_changes", { event: "*", schema: "public", table, filter }, () => router.refresh())
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router, table, filter]);
}
