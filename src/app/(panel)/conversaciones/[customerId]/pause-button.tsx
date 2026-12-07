"use client";

import { useState, useTransition } from "react";
import { IconPause, IconPlay } from "@/components/icons";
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
        aria-label={pending ? "Guardando" : paused ? "Reanudar bot" : "Pausar bot"}
        title={paused ? "Reanudar bot" : "Pausar bot"}
        className={`tap inline-flex size-11 shrink-0 items-center justify-center rounded-full border disabled:opacity-60 ${
          paused ? "border-barro bg-barro text-papel" : "border-line bg-papel text-cacao"
        }`}
      >
        {paused ? <IconPlay className="size-5" /> : <IconPause className="size-5" />}
      </button>
      {error ? (
        <p role="alert" className="alert text-xs">
          {error}
        </p>
      ) : null}
    </div>
  );
}
