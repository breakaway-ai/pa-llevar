"use client";

import { useEffect, useRef } from "react";

/** Keeps the newest message in view, or the start of an older page. */
export function ScrollToEnd({ count, edge = "end" }: { count: number; edge?: "start" | "end" }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = end.current?.parentElement;
    if (!list) return;
    list.scrollTo({ top: edge === "start" ? 0 : list.scrollHeight });
  }, [count, edge]);
  return <div ref={end} aria-hidden />;
}
