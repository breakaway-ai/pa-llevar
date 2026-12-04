"use client";

import { useState, useTransition } from "react";
import { formatMXN } from "@/lib/domain/money";
import { Alert } from "@/components/ui";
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
  live: { label: "Publicado hoy", note: "Los clientes ya pueden pedir de este menú.", tone: "bg-cilantro-soft text-cilantro" },
  old: {
    label: "Publicado otro día",
    note: "Los clientes no pueden pedir hasta que publiques el menú de hoy.",
    tone: "bg-maiz text-maiz-deep",
  },
  draft: {
    label: "Borrador",
    note: "Revisa nombres y precios, y publícalo para empezar a recibir pedidos.",
    tone: "border border-line bg-papel text-cacao",
  },
};

function dishMeta(dish: Dish): string {
  if (dish.category && dish.description) return `${dish.category} · ${dish.description}`;
  return dish.category || dish.description || "Toca para editar";
}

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
    <section className="flex flex-col gap-4" aria-busy={pending}>
      <div className={`rounded-2xl px-4 py-3 ${info.tone}`}>
        <p className="font-bold">{info.label}</p>
        <p className="text-sm leading-relaxed">{info.note}</p>
      </div>

      {error ? <Alert>{error}</Alert> : null}

      <ul className="flex flex-col gap-3">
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
            <li key={dish.id} className={`card flex items-start gap-3 p-3 ${dish.available ? "" : "bg-crema shadow-none"}`}>
              <span
                aria-hidden
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-maiz font-display text-lg font-semibold text-barro-deep"
              >
                {dish.emoji || dish.name.slice(0, 1)}
              </span>
              <button type="button" className="min-h-11 min-w-0 flex-1 py-0.5 text-left" onClick={() => setEditing(dish.id)}>
                <p className="truncate font-bold">{dish.name}</p>
                <p className="truncate text-sm text-cacao-suave">{dishMeta(dish)}</p>
                <p className="mt-1 font-display text-lg font-semibold tabular-nums">{formatMXN(dish.priceCents)}</p>
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={dish.available}
                aria-label={`${dish.name}: ${dish.available ? "disponible" : "agotado"}`}
                disabled={pending}
                onClick={() => act(() => toggleAvailable(dish.id))}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-1 whitespace-nowrap"
              >
                <span className={`text-sm font-extrabold ${dish.available ? "text-cilantro" : "text-cacao-suave"}`}>
                  {dish.available ? "Hay" : "Agotado"}
                </span>
                <span aria-hidden className={`relative h-7 w-12 rounded-full ${dish.available ? "bg-cilantro" : "bg-line"}`}>
                  <span className={`absolute top-1 size-5 rounded-full bg-papel shadow ${dish.available ? "left-6" : "left-1"}`} />
                </span>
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
        <button type="button" onClick={() => setEditing("new")} className="btn btn-secondary w-full border-dashed">
          + Agregar platillo
        </button>
      )}

      {dishes.length === 0 ? (
        <p className="text-sm leading-relaxed text-cacao-suave">Agrega al menos un platillo para poder publicar.</p>
      ) : null}

      <button
        type="button"
        disabled={pending || dishes.length === 0}
        onClick={() => act(() => publish(menuId))}
        className="btn btn-cilantro h-14 w-full text-lg"
      >
        {pending ? "Guardando…" : status === "live" ? "Volver a publicar" : "Publicar menú de hoy"}
      </button>

      <div className="card p-4">
        <p className="font-display text-xl font-semibold text-barro-deep">Así lo ven tus clientes en WhatsApp</p>
        <p className="mt-1 mb-3 text-sm leading-relaxed text-cacao-suave">
          Esta imagen se manda sola cuando alguien escribe. Los precios son los que acabas de revisar.
        </p>
        {/* A draft has no stored image yet, so the preview is rendered on demand. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={imageUrl ?? JSON.stringify(dishes)}
          src={status === "draft" || !imageUrl ? `/api/menu-image/${menuId}?v=${hash(dishes)}` : imageUrl}
          alt="Imagen del menú del día"
          width={1080}
          height={1350}
          className="h-auto w-full rounded-2xl border border-line"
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
  return (
    <form
      className="card flex flex-col gap-3 border-barro p-4 ring-2 ring-barro"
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
        <label className="flex w-20 shrink-0 flex-col gap-1 text-sm font-bold text-cacao">
          Emoji
          <input name="emoji" defaultValue={dish?.emoji} maxLength={4} placeholder="🍽️" className="field px-1 text-center" />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-bold text-cacao">
          Nombre
          <input name="name" defaultValue={dish?.name} required placeholder="Chilaquiles verdes" className="field" />
        </label>
      </div>
      <div className="flex gap-2">
        <label className="flex w-28 shrink-0 flex-col gap-1 text-sm font-bold text-cacao">
          Precio ($)
          <input
            name="pesos"
            type="number"
            inputMode="decimal"
            min="1"
            step="0.5"
            required
            defaultValue={dish ? dish.priceCents / 100 : undefined}
            placeholder="85"
            className="field"
          />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-bold text-cacao">
          Categoría
          <input name="category" defaultValue={dish?.category} placeholder="Desayunos" className="field" />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm font-bold text-cacao">
        Descripción
        <input
          name="description"
          defaultValue={dish?.description}
          maxLength={80}
          placeholder="Con crema y queso"
          className="field"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={props.disabled} className="btn btn-primary min-w-28 flex-1">
          Guardar
        </button>
        <button type="button" onClick={props.onCancel} className="btn btn-ghost">
          Cancelar
        </button>
        {props.onRemove ? (
          <button type="button" disabled={props.disabled} onClick={props.onRemove} className="btn btn-danger">
            Quitar
          </button>
        ) : null}
      </div>
    </form>
  );
}
