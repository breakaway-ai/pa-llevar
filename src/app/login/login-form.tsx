"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { browserDb } from "@/lib/db/client";

export function LoginForm({ initialError = null }: { initialError?: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(initialError);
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
    <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-5">
      <label className="flex flex-col gap-1.5 text-sm font-bold text-cacao">
        Correo
        <input name="email" type="email" required autoComplete="email" inputMode="email" className="field" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-bold text-cacao">
        Contraseña
        <input name="password" type="password" required autoComplete="current-password" className="field" />
      </label>
      {error ? (
        <p role="alert" className="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={busy} aria-busy={busy} className="btn btn-primary h-12 w-full text-base">
        {busy ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
