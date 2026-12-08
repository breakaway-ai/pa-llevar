"use client";

import { useState, useTransition } from "react";
import { saveTables } from "./actions";

export function TablesForm({ tableCount }: { tableCount: number | null }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage(null);
    startTransition(async () => {
      const result = await saveTables(form);
      setMessage(
        result.ok ? { ok: true, text: "Mesas guardadas." } : { ok: false, text: result.error },
      );
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className="label">
        ¿Cuántas mesas tienes?
        <input
          name="tableCount"
          type="number"
          inputMode="numeric"
          min={1}
          max={200}
          step={1}
          defaultValue={tableCount ?? ""}
          className="field"
        />
      </label>
      <p className="text-sm text-cacao-suave">
        Cuando alguien pida para comer aquí, el bot solo acepta un número entre 1 y esta cantidad. Si lo dejas vacío,
        pregunta el número pero no puede comprobarlo.
      </p>
      {message ? (
        message.ok ? (
          <p role="status" className="text-sm font-bold text-cilantro">
            {message.text}
          </p>
        ) : (
          <p role="alert" className="alert">
            {message.text}
          </p>
        )
      ) : null}
      <button type="submit" disabled={pending} aria-busy={pending} className="btn btn-primary self-start">
        {pending ? "Guardando…" : "Guardar mesas"}
      </button>
    </form>
  );
}
