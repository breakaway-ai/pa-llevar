"use client";

import { useState, useTransition } from "react";
import { renameRestaurant } from "./actions";

export function RenameForm({ name }: { name: string }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage(null);
    startTransition(async () => {
      const result = await renameRestaurant(form);
      setMessage(result.ok ? { ok: true, text: "Nombre guardado." } : { ok: false, text: result.error });
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className="label">
        Nombre de la fonda
        <input
          name="name"
          required
          minLength={2}
          maxLength={80}
          defaultValue={name}
          autoComplete="organization"
          className="field"
        />
      </label>
      <p className="text-sm text-cacao-suave">Así te presenta el bot y así sale en la imagen del menú.</p>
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
        {pending ? "Guardando…" : "Guardar nombre"}
      </button>
    </form>
  );
}
