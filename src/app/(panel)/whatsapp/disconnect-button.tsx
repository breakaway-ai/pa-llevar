"use client";

import { useState, useTransition } from "react";
import { disconnectWhatsApp } from "./actions";

/** Confirms, then drops the WhatsApp link. The server redirects when it finishes. */
export function DisconnectWhatsApp({ locked = false }: { locked?: boolean }) {
  const [ask, setAsk] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (locked) {
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setAsk(true)}
          aria-expanded={ask}
          className="btn btn-locked w-full sm:w-auto sm:self-start"
        >
          Desconectar WhatsApp
        </button>
        {ask ? (
          <p role="status" className="notice">
            Esta es la cuenta de demostración. El número se queda conectado para que cualquiera pueda pedir, así que no
            se puede desconectar.
          </p>
        ) : null}
      </div>
    );
  }

  function confirm() {
    setError(null);
    start(async () => {
      const result = await disconnectWhatsApp();
      if (result && !result.ok) setError(result.error);
    });
  }

  if (!ask) {
    return (
      <button type="button" onClick={() => setAsk(true)} className="btn btn-danger w-full sm:w-auto sm:self-start">
        Desconectar WhatsApp
      </button>
    );
  }

  return (
    <div className="card flex flex-col gap-3 p-4">
      <p className="font-extrabold text-barro-deep">¿Desconectar este WhatsApp?</p>
      <p className="leading-relaxed text-cacao-suave">
        El bot deja de contestar en este número y se borra el acceso guardado. Los pedidos y los chats se quedan. El
        número sigue en tu app de WhatsApp Business y lo puedes volver a conectar.
      </p>
      {error ? (
        <p role="alert" className="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={confirm}
          disabled={pending}
          aria-busy={pending}
          className="btn btn-danger"
        >
          {pending ? "Desconectando…" : "Sí, desconectar"}
        </button>
        <button type="button" onClick={() => setAsk(false)} disabled={pending} className="btn btn-ghost">
          Cancelar
        </button>
      </div>
    </div>
  );
}
