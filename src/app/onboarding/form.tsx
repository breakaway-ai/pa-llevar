"use client";

import { useState, useTransition } from "react";
import { createRestaurant } from "./actions";

export function OnboardingForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const result = await createRestaurant(form);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-4 p-5">
      <label className="flex flex-col gap-1.5 text-sm font-bold text-cacao">
        Nombre de la fonda
        <input
          name="name"
          required
          minLength={2}
          maxLength={80}
          autoComplete="organization"
          placeholder="Fonda Doña Mary"
          className="field"
        />
      </label>
      {error ? (
        <p role="alert" className="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} aria-busy={pending} className="btn btn-primary h-12 w-full">
        {pending ? "Creando…" : "Crear mi fonda"}
      </button>
    </form>
  );
}
