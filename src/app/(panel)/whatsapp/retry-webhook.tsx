"use client";

import { useState, useTransition } from "react";
import { retryWebhook } from "./actions";

export function RetryWebhook() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function retry() {
    setError(null);
    startTransition(async () => {
      const result = await retryWebhook();
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={retry}
        disabled={pending}
        className="h-11 rounded-xl border border-orange-300 bg-white font-semibold text-orange-900 disabled:opacity-60"
      >
        {pending ? "Reintentando…" : "Reintentar webhook"}
      </button>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
