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
        aria-pressed={paused}
        onClick={toggle}
        className={`btn h-11 px-3 text-sm whitespace-nowrap ${paused ? "btn-primary" : "btn-secondary"}`}
      >
        {pending ? "Guardando…" : paused ? "Reanudar bot" : "Pausar bot"}
      </button>
      {error ? (
        <p role="alert" className="alert text-xs">
          {error}
        </p>
      ) : null}
    </div>
  );
}
