"use client";

import { useState, useTransition } from "react";
import { formatMXN } from "@/lib/domain/money";
import { publish, removeDish, saveDish, toggleAvailable, type ActionResult } from "./actions";

type Dish = {
  id: string;
  name: string;
  description: string;
  category: string;
  emoji: string;
  priceCents: number;
  available: boolean;
};

type Props = {
  menuId: string;
  /** live: published today. old: published on a previous day. draft: not published yet. */
  status: "live" | "old" | "draft";
  imageUrl: string | null;
  dishes: Dish[];
};

const STATUS_TEXT = {
  live: { label: "Publicado hoy", note: "Los clientes ya pueden pedir de este menú.", tone: "bg-green-100 text-green-900" },
  old: {
    label: "Publicado otro día",
    note: "Los clientes no pueden pedir hasta que publiques el menú de hoy.",
    tone: "bg-amber-100 text-amber-900",
  },
  draft: {
    label: "Borrador",
    note: "Revisa nombres y precios, y publícalo para empezar a recibir pedidos.",
    tone: "bg-stone-200 text-stone-800",
  },
};

export function MenuEditor({ menuId, status, imageUrl, dishes }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | "new" | null>(null);

  function act(work: () => Promise<ActionResult>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await work();
      if (result.ok) after?.();
      else setError(result.error);
    });
  }

  const info = STATUS_TEXT[status];

  return (
    <section className="flex flex-col gap-3" aria-busy={pending}>
      <div className={`rounded-2xl p-3 ${info.tone}`}>
        <p className="font-semibold">{info.label}</p>
        <p className="text-sm">{info.note}</p>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      <ul className="flex flex-col gap-2">
        {dishes.map((dish) =>
          editing === dish.id ? (
            <li key={dish.id}>
              <DishForm
                dish={dish}
                disabled={pending}
                onCancel={() => setEditing(null)}
                onSave={(values) => act(() => saveDish({ dishId: dish.id, ...values }), () => setEditing(null))}
                onRemove={() => act(() => removeDish(dish.id), () => setEditing(null))}
              />
            </li>
          ) : (
            <li
              key={dish.id}
              className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ${dish.available ? "" : "opacity-60"}`}
            >
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setEditing(dish.id)}>
                <p className="truncate font-semibold">
                  {dish.emoji ? `${dish.emoji} ` : ""}
                  {dish.name}
                </p>
                <p className="truncate text-sm text-stone-500">
                  {dish.category ? `${dish.category} · ` : ""}
                  {dish.description || "Toca para editar"}
                </p>
              </button>
              <p className="shrink-0 font-semibold tabular-nums">{formatMXN(dish.priceCents)}</p>
              <button
                type="button"
                role="switch"
                aria-checked={dish.available}
                aria-label={`${dish.name}: ${dish.available ? "disponible" : "agotado"}`}
                disabled={pending}
                onClick={() => act(() => toggleAvailable(dish.id))}
                className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold ${
                  dish.available ? "bg-green-100 text-green-900" : "bg-stone-200 text-stone-700"
                }`}
              >
                {dish.available ? "Hay" : "Agotado"}
              </button>
            </li>
          ),
        )}
      </ul>

      {editing === "new" ? (
        <DishForm
          disabled={pending}
          onCancel={() => setEditing(null)}
          onSave={(values) => act(() => saveDish({ menuId, ...values }), () => setEditing(null))}
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="h-12 rounded-2xl border-2 border-dashed border-orange-300 font-semibold text-orange-800"
        >
          + Agregar platillo
        </button>
      )}

      <button
        type="button"
        disabled={pending || dishes.length === 0}
        onClick={() => act(() => publish(menuId))}
        className="h-14 rounded-2xl bg-green-700 text-lg font-semibold text-white shadow-sm disabled:opacity-60"
      >
        {pending ? "Guardando…" : status === "live" ? "Volver a publicar" : "Publicar menú de hoy"}
      </button>

      <div className="rounded-2xl bg-white p-3 shadow-sm">
        <p className="mb-2 font-semibold">Así lo ven tus clientes en WhatsApp</p>
        {/* A draft has no stored image yet, so the preview is rendered on demand. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={imageUrl ?? JSON.stringify(dishes)}
          src={status === "draft" || !imageUrl ? `/api/menu-image/${menuId}?v=${hash(dishes)}` : imageUrl}
          alt="Imagen del menú del día"
          width={1080}
          height={1350}
          className="h-auto w-full rounded-xl border border-orange-100"
        />
      </div>
    </section>
  );
}

/** Changes whenever a dish changes, so the browser asks for a fresh preview. */
function hash(dishes: Dish[]): number {
  const text = JSON.stringify(dishes);
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

type FormValues = { name: string; description: string; category: string; emoji: string; pesos: number };

function DishForm(props: {
  dish?: Dish;
  disabled: boolean;
  onSave: (values: FormValues) => void;
  onCancel: () => void;
  onRemove?: () => void;
}) {
  const { dish } = props;
  const field = "h-11 rounded-xl border border-stone-300 px-3 text-base outline-none focus:border-orange-600";
  return (
    <form
      className="flex flex-col gap-2 rounded-2xl bg-white p-3 shadow-sm ring-2 ring-orange-400"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        props.onSave({
          name: String(form.get("name")),
          description: String(form.get("description")),
          category: String(form.get("category")),
          emoji: String(form.get("emoji")),
          pesos: Number(form.get("pesos")),
        });
      }}
    >
      <div className="flex gap-2">
        <input
          name="emoji"
          aria-label="Emoji"
          defaultValue={dish?.emoji}
          maxLength={4}
          placeholder="🍽️"
          className={`${field} w-14 text-center`}
        />
        <input
          name="name"
          aria-label="Nombre del platillo"
          defaultValue={dish?.name}
          required
          placeholder="Nombre del platillo"
          className={`${field} min-w-0 flex-1`}
        />
      </div>
      <div className="flex gap-2">
        <label className="flex items-center gap-1 text-stone-600">
          $
          <input
            name="pesos"
            aria-label="Precio en pesos"
            type="number"
            inputMode="decimal"
            min="1"
            step="0.5"
            required
            defaultValue={dish ? dish.priceCents / 100 : undefined}
            placeholder="85"
            className={`${field} w-24`}
          />
        </label>
        <input
          name="category"
          aria-label="Categoría"
          defaultValue={dish?.category}
          placeholder="Categoría"
          className={`${field} min-w-0 flex-1`}
        />
      </div>
      <input
        name="description"
        aria-label="Descripción"
        defaultValue={dish?.description}
        maxLength={80}
        placeholder="Descripción corta"
        className={field}
      />
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={props.disabled}
          className="h-11 flex-1 rounded-xl bg-orange-700 font-semibold text-white disabled:opacity-60"
        >
          Guardar
        </button>
        <button type="button" onClick={props.onCancel} className="h-11 rounded-xl px-4 font-semibold text-stone-600">
          Cancelar
        </button>
        {props.onRemove ? (
          <button
            type="button"
            disabled={props.disabled}
            onClick={props.onRemove}
            className="h-11 rounded-xl px-3 font-semibold text-red-700"
          >
            Quitar
          </button>
        ) : null}
      </div>
    </form>
  );
}
