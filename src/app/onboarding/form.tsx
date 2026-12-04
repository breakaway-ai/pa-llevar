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
    <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm">
      <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
        Nombre de la fonda
        <input
          name="name"
          required
          minLength={2}
          maxLength={80}
          autoComplete="organization"
          placeholder="Fonda Doña Mary"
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
        disabled={pending}
        className="h-12 rounded-xl bg-orange-700 text-base font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Creando…" : "Crear mi fonda"}
      </button>
    </form>
  );
}
