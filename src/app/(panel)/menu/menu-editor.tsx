"use client";

import { useState, useTransition } from "react";
import { formatMXN } from "@/lib/domain/money";
import { IconPlus } from "@/components/icons";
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
    <section
      className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-8"
      aria-busy={pending}
    >
      <div className="flex min-w-0 flex-col gap-4">
        <div className={`rounded-2xl px-4 py-3 ${info.tone}`}>
          <p className="font-bold">{info.label}</p>
          <p className="text-sm leading-relaxed">{info.note}</p>
        </div>

        {error ? <Alert>{error}</Alert> : null}

        <ul className="card divide-y divide-line overflow-hidden">
          {dishes.map((dish) =>
            editing === dish.id ? (
              <li key={dish.id} className="p-2">
                <DishForm
                  dish={dish}
                  disabled={pending}
                  onCancel={() => setEditing(null)}
                  onSave={(values) => act(() => saveDish({ dishId: dish.id, ...values }), () => setEditing(null))}
                  onRemove={() => act(() => removeDish(dish.id), () => setEditing(null))}
                />
              </li>
            ) : (
              <li key={dish.id} className={`flex items-center gap-3 px-3 py-2.5 ${dish.available ? "" : "bg-crema"}`}>
                <span
                  aria-hidden
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-maiz font-display text-lg font-semibold text-barro-deep"
                >
                  {dish.emoji || dish.name.slice(0, 1)}
                </span>
                <button
                  type="button"
                  className="tap -my-1 flex min-h-12 min-w-0 flex-1 flex-col items-start justify-center rounded-xl px-2 py-1 text-left"
                  onClick={() => setEditing(dish.id)}
                >
                  <span className="flex w-full min-w-0 flex-col sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                    <span className="line-clamp-2 font-bold sm:truncate">{dish.name}</span>
                    <span className="shrink-0 font-display text-lg font-semibold tabular-nums">{formatMXN(dish.priceCents)}</span>
                  </span>
                  <span className="flex w-full min-w-0 items-center gap-2 text-sm text-cacao-suave">
                    {dish.category ? (
                      <span className="shrink-0 rounded-full bg-crema px-2 py-px text-xs font-bold text-cacao-suave ring-1 ring-line">
                        {dish.category}
                      </span>
                    ) : null}
                    <span className="truncate">{dish.description || (dish.category ? "" : "Toca para editar")}</span>
                  </span>
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={dish.available}
                  aria-label={`${dish.name}: ${dish.available ? "disponible" : "agotado"}`}
                  disabled={pending}
                  onClick={() => act(() => toggleAvailable(dish.id))}
                  className="group inline-flex min-h-11 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 whitespace-nowrap disabled:cursor-progress sm:flex-row sm:gap-2"
                >
                  <span
                    className={`order-last text-xs font-extrabold sm:order-first sm:w-17 sm:text-right sm:text-sm ${dish.available ? "text-cilantro" : "text-cacao-suave"}`}
                  >
                    {dish.available ? "Hay" : "Agotado"}
                  </span>
                  <span
                    aria-hidden
                    className={`relative h-7 w-12 rounded-full transition-colors duration-200 ${dish.available ? "bg-cilantro" : "bg-cacao-tenue"}`}
                  >
                    <span
                      className={`absolute top-1 left-1 size-5 rounded-full bg-papel shadow-card transition-transform duration-200 ease-salida group-active:scale-90 ${
                        dish.available ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </span>
                </button>
              </li>
            ),
          )}
          <li className="p-2">
            {editing === "new" ? (
              <DishForm
                disabled={pending}
                onCancel={() => setEditing(null)}
                onSave={(values) => act(() => saveDish({ menuId, ...values }), () => setEditing(null))}
              />
            ) : (
              <button type="button" onClick={() => setEditing("new")} className="btn btn-ghost w-full justify-start">
                <IconPlus className="size-5" />
                Agregar platillo
              </button>
            )}
          </li>
        </ul>

        {dishes.length === 0 ? (
          <p className="text-sm leading-relaxed text-cacao-suave">Agrega al menos un platillo para poder publicar.</p>
        ) : null}

        <div className={`z-10 lg:static ${editing ? "" : "sticky bottom-[calc(5rem+env(safe-area-inset-bottom))]"}`}>
          <button
            type="button"
            disabled={pending || dishes.length === 0}
            aria-busy={pending}
            onClick={() => act(() => publish(menuId))}
            className="btn btn-cilantro btn-lg w-full shadow-lift"
          >
            {pending ? "Guardando…" : status === "live" ? "Volver a publicar" : "Publicar menú de hoy"}
          </button>
        </div>
      </div>

      <aside className="card p-4 xl:sticky xl:top-24" aria-labelledby="vista-whatsapp">
        <h2 id="vista-whatsapp" className="font-display text-xl font-semibold text-barro-deep">
          Así lo ven tus clientes en WhatsApp
        </h2>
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
          className="mx-auto h-auto w-full max-w-sm rounded-2xl border border-line bg-crema"
        />
      </aside>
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
      className="flex flex-col gap-3 rounded-2xl bg-papel p-3 ring-2 ring-barro sm:p-4"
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
      <div className="grid grid-cols-[5rem_minmax(0,1fr)] gap-2 sm:grid-cols-[5rem_minmax(0,1fr)_8rem]">
        <label className="label">
          Emoji
          <input name="emoji" defaultValue={dish?.emoji} maxLength={4} className="field px-1 text-center" />
        </label>
        <label className="label min-w-0">
          Nombre
          <input name="name" defaultValue={dish?.name} required placeholder="Chilaquiles verdes" className="field" />
        </label>
        <label className="label col-span-2 sm:col-span-1">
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
      </div>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
        <label className="label">
          Categoría
          <input name="category" defaultValue={dish?.category} placeholder="Desayunos" className="field" />
        </label>
        <label className="label">
          Descripción
        <input
          name="description"
          defaultValue={dish?.description}
          maxLength={80}
          placeholder="Con crema y queso"
          className="field"
        />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={props.disabled} aria-busy={props.disabled} className="btn btn-primary min-w-28 flex-1 sm:flex-none">
          Guardar
        </button>
        <button type="button" onClick={props.onCancel} className="btn btn-ghost">
          Cancelar
        </button>
        {props.onRemove ? (
          <button type="button" disabled={props.disabled} onClick={props.onRemove} className="btn btn-danger sm:ml-auto">
            Quitar
          </button>
        ) : null}
      </div>
    </form>
  );
}
