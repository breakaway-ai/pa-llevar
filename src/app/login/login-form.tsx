"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { browserDb } from "@/lib/db/client";

export function LoginForm({
  initialError = null,
  initialSignup = false,
  emailRedirectTo = null,
}: {
  initialError?: string | null;
  initialSignup?: boolean;
  /** Canonical /auth/callback. The browser origin is only used when the server has no public URL. */
  emailRedirectTo?: string | null;
}) {
  const router = useRouter();
  const [signup, setSignup] = useState(initialSignup);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setBusy(true);
    setError(null);
    setNotice(null);

    if (signup) {
      const { data, error } = await browserDb().auth.signUp({
        email,
        password,
        options: { emailRedirectTo: emailRedirectTo || `${window.location.origin}/auth/callback` },
      });
      setBusy(false);
      if (error) {
        setError(
          error.code === "user_already_exists"
            ? "Ese correo ya tiene cuenta. Entra con tu contraseña."
            : "No se pudo crear la cuenta. Revisa el correo y usa una contraseña de al menos 6 caracteres.",
        );
        return;
      }
      if (!data.session) {
        setNotice("Te mandamos un correo. Ábrelo para confirmar tu cuenta y luego entra aquí.");
        return;
      }
      router.replace("/onboarding");
      router.refresh();
      return;
    }

    const { error } = await browserDb().auth.signInWithPassword({ email, password });
    if (error) {
      setError("Correo o contraseña incorrectos.");
      setBusy(false);
      return;
    }
    router.replace("/pedidos");
    router.refresh();
  }

  function toggle() {
    setSignup(!signup);
    setError(null);
    setNotice(null);
  }

  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-5">
      <label className="label">
        Correo
        <input name="email" type="email" required autoComplete="email" inputMode="email" className="field" />
      </label>
      <label className="label">
        Contraseña
        <input
          name="password"
          type="password"
          required
          minLength={signup ? 6 : undefined}
          autoComplete={signup ? "new-password" : "current-password"}
          className="field"
        />
      </label>
      {error ? (
        <p role="alert" className="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="notice">
          {notice}
        </p>
      ) : null}
      <button type="submit" disabled={busy} aria-busy={busy} className="btn btn-primary btn-lg w-full">
        {signup ? (busy ? "Creando cuenta…" : "Crear cuenta") : busy ? "Entrando…" : "Entrar"}
      </button>
      <button type="button" onClick={toggle} className="text-link min-h-11 text-sm">
        {signup ? "¿Ya tienes cuenta? Entra" : "¿No tienes cuenta? Crea una"}
      </button>
    </form>
  );
}
