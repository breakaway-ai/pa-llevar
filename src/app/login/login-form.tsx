"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { browserDb } from "@/lib/db/client";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    const { error } = await browserDb().auth.signInWithPassword({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    if (error) {
      setError("Correo o contraseña incorrectos.");
      setBusy(false);
      return;
    }
    router.replace("/pedidos");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm">
      <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
        Correo
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          className="h-12 rounded-xl border border-stone-300 px-3 text-base text-stone-900 outline-none focus:border-orange-600"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
        Contraseña
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="h-12 rounded-xl border border-stone-300 px-3 text-base text-stone-900 outline-none focus:border-orange-600"
        />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className="h-12 rounded-xl bg-orange-700 text-base font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
