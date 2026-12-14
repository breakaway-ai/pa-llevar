"use client";

import { useState, useTransition } from "react";
import { saveClabe } from "./actions";

export function ClabeForm({ holder, hasAccount }: { holder: string; hasAccount: boolean }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    setMessage(null);
    startTransition(async () => {
      const result = await saveClabe(form);
      setMessage(
        result.ok
          ? { ok: true, text: hasAccount ? "Cuenta actualizada." : "Cuenta registrada." }
          : { ok: false, text: result.error },
      );
      if (result.ok) {
        const clabe = formEl.elements.namedItem("clabe");
        if (clabe instanceof HTMLInputElement) clabe.value = "";
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className="label">
        Nombre del titular
        <input
          name="holder"
          required
          minLength={2}
          maxLength={255}
          defaultValue={holder}
          autoComplete="name"
          className="field"
        />
      </label>
      <label className="label">
        CLABE
        <input
          name="clabe"
          required
          inputMode="numeric"
          autoComplete="off"
          minLength={18}
          maxLength={22}
          placeholder="18 dígitos"
          aria-describedby="clabe-ayuda"
          className="field"
        />
      </label>
      <p id="clabe-ayuda" className="text-sm text-cacao-suave">
        {hasAccount
          ? "Para cambiarla, escribe la CLABE completa. Solo guardamos los últimos 4."
          : "Solo guardamos los últimos 4. La CLABE completa se la mandamos a pey y no se queda aquí."}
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
        {pending ? "Guardando…" : hasAccount ? "Cambiar cuenta" : "Guardar cuenta"}
      </button>
    </form>
  );
}
