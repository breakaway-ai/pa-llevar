"use client";

import { useState, useTransition } from "react";
import { setBotPaused } from "../actions";

export function PauseButton({ customerId, paused }: { customerId: string; paused: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    setError(null);
    startTransition(async () => {
      const result = await setBotPaused(customerId, !paused);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={toggle}
        className={`h-10 rounded-xl px-3 text-sm font-semibold disabled:opacity-60 ${
          paused ? "bg-orange-700 text-white" : "bg-white text-orange-900"
        }`}
      >
        {pending ? "Guardando…" : paused ? "Reanudar bot" : "Pausar bot"}
      </button>
      {error ? (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
