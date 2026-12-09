"use client";

import { useState, useTransition } from "react";
import { BOT_TONES, type BotToneId } from "@/lib/bot/tone";
import { saveTone } from "./actions";

export function ToneForm({ tone }: { tone: string | null }) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const selected: BotToneId = BOT_TONES.some((item) => item.id === tone) ? (tone as BotToneId) : "calido";

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage(null);
    startTransition(async () => {
      const result = await saveTone(form);
      setMessage(result.ok ? { ok: true, text: "Tono guardado." } : { ok: false, text: result.error });
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Tono del bot</legend>
        {BOT_TONES.map((item) => (
          <label
            key={item.id}
            className="flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border border-line px-3 py-3 has-[:checked]:border-barro has-[:checked]:bg-crema"
          >
            <input
              type="radio"
              name="tone"
              value={item.id}
              defaultChecked={item.id === selected}
              className="mt-1 size-5 shrink-0 accent-barro"
            />
            <span className="min-w-0">
              <span className="block font-bold text-cacao">{item.label}</span>
              <span className="mt-1 block text-sm leading-relaxed text-cacao-suave">«{item.example}»</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="text-sm text-cacao-suave">
        Así le habla el bot a tus clientes. No cambia los precios, ni cuándo cobra, ni las cuentas abiertas.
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
        {pending ? "Guardando…" : "Guardar tono"}
      </button>
    </form>
  );
}
