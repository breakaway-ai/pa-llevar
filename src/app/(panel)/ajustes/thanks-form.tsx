"use client";

import { useState, useTransition } from "react";
import { saveThanks } from "./actions";

export function ThanksForm({ thank, reviewUrl }: { thank: boolean; reviewUrl: string | null }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage(null);
    startTransition(async () => {
      const result = await saveThanks(form);
      setMessage(result.ok ? { ok: true, text: "Guardado." } : { ok: false, text: result.error });
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className="flex min-h-11 cursor-pointer items-start gap-3 font-bold text-cacao">
        <input name="thank" type="checkbox" defaultChecked={thank} className="mt-0.5 size-6 shrink-0 accent-barro" />
        <span>
          Agradecer al entregar
          <span className="block text-sm font-normal text-cacao-suave">
            Cuando marcas un pedido como entregado, el bot le escribe al cliente para darle las gracias.
          </span>
        </span>
      </label>
      <label className="label">
        Enlace para dejar reseña en Google (opcional)
        <input
          name="reviewUrl"
          type="url"
          inputMode="url"
          defaultValue={reviewUrl ?? ""}
          placeholder="https://g.page/r/…/review"
          className="field"
        />
      </label>
      <p className="text-sm text-cacao-suave">
        Lo sacas en tu Perfil de Negocio de Google, en «Pedir reseñas». Si lo pones, va en el mensaje de agradecimiento.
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
        {pending ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}
