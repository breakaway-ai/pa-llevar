"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { requestAccount } from "./actions";

export function ContactForm() {
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await requestAccount(form);
      if (result.ok) setSent(true);
      else setError(result.error);
    });
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {sent ? (
        <motion.div
          key="sent"
          role="status"
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 320, damping: 24 }}
          className="card flex flex-col gap-2 border-2 border-cilantro p-6"
        >
          <span className="badge w-fit bg-cilantro text-papel">Solicitud enviada</span>
          <p className="font-display text-xl font-semibold text-barro-deep">¡Gracias! Ya tenemos tus datos.</p>
          <p className="leading-relaxed text-cacao-suave">
            Te escribimos por WhatsApp o por correo para crear la cuenta de tu fonda y ayudarte a conectar tu número.
          </p>
        </motion.div>
      ) : (
        <motion.form
          key="form"
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2 }}
          onSubmit={onSubmit}
          className="card flex flex-col gap-4 p-5 md:p-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">
              Tu nombre
              <input name="name" required minLength={2} maxLength={80} autoComplete="name" className="field" />
            </label>
            <label className="label">
              Nombre de la fonda
              <input
                name="restaurant_name"
                required
                minLength={2}
                maxLength={80}
                autoComplete="organization"
                placeholder="Fonda Doña Mary"
                className="field"
              />
            </label>
            <label className="label">
              WhatsApp
              <input
                name="phone"
                type="tel"
                required
                autoComplete="tel-national"
                inputMode="tel"
                placeholder="55 1234 5678"
                className="field tabular-nums"
              />
            </label>
            <label className="label">
              Correo
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                inputMode="email"
                className="field"
              />
            </label>
          </div>
          <label className="label">
            ¿Algo que debamos saber? (opcional)
            <textarea
              name="message"
              maxLength={1000}
              rows={3}
              placeholder="Cuántos pedidos tienes al día, en qué horario vendes…"
              className="field h-auto py-3"
            />
          </label>
          <label aria-hidden className="absolute -left-[9999px]">
            No llenes este campo
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
          {error ? (
            <p role="alert" className="alert">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className="btn btn-primary btn-lg w-full sm:w-auto sm:self-start"
          >
            {pending ? "Enviando…" : "Pedir la cuenta de mi fonda"}
          </button>
          <p className="text-sm text-cacao-suave">
            Usamos tus datos solo para contactarte sobre tu cuenta. Lee el{" "}
            <a href="/privacidad" className="text-link">
              aviso de privacidad
            </a>
            .
          </p>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
