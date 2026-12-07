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
      <button type="button" onClick={retry} disabled={pending} aria-busy={pending} className="btn btn-secondary w-full sm:w-auto sm:self-start">
        {pending ? "Reintentando…" : "Reintentar webhook"}
      </button>
      {error ? (
        <p role="alert" className="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
