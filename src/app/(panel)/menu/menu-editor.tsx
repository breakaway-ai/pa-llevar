"use client";

import { useOptimistic, useState, useTransition } from "react";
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

type MenuStatus = "live" | "old" | "draft";

type Props = {
  menuId: string;
  dishes: Dish[];
};

/** Sits under the menu photo, so publishing does not wait at the bottom of the list. */
export function PublishMenu({
  menuId,
  status,
  canPublish,
}: {
  menuId: string;
  status: MenuStatus;
  canPublish: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-2">
      {error ? <Alert>{error}</Alert> : null}
      <button
        type="button"
        disabled={pending || !canPublish}
        aria-busy={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await publish(menuId);
            if (!result.ok) setError(result.error);
          });
        }}
        className="btn btn-cilantro btn-lg w-full"
      >
        {pending ? "Guardando…" : status === "live" ? "Volver a publicar" : "Publicar menú de hoy"}
      </button>
    </div>
  );
}

export function MenuEditor({ menuId, dishes }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | "new" | null>(dishes.length === 0 ? "new" : null);

  // The switch flips at once; if the server says no, React drops the optimistic value.
  const [shown, flipShown] = useOptimistic(dishes, (current, dishId: string) =>
    current.map((d) => (d.id === dishId ? { ...d, available: !d.available } : d)),
  );
  const [, startToggle] = useTransition();

  function toggle(dishId: string) {
    setError(null);
    startToggle(async () => {
      flipShown(dishId);
      const result = await toggleAvailable(dishId);
      if (!result.ok) setError(result.error);
    });
  }

  function act(work: () => Promise<ActionResult>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await work();
      if (result.ok) after?.();
      else setError(result.error);
    });
  }

  return (
    <section className="max-w-3xl" aria-busy={pending}>
      <div className="flex min-w-0 flex-col gap-4">
        {error ? <Alert>{error}</Alert> : null}

        <div className="card overflow-hidden">
          {groupByCategory(shown).map((group) => (
            <section key={group.category || "sin-categoria"} aria-label={group.category || "Platillos"}>
              {group.category ? (
                <h3 className="flex items-center gap-3 px-4 pt-4 pb-1 font-display text-lg font-semibold text-barro italic">
                  {group.category}
                  <span aria-hidden className="h-px flex-1 bg-line" />
                </h3>
              ) : null}
              <ul>
                {group.dishes.map((dish) =>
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
                    <li key={dish.id} className="flex items-center gap-2 px-2 py-1.5 sm:gap-3 sm:px-3">
                      <button
                        type="button"
                        onClick={() => setEditing(dish.id)}
                        className="tap group/dish flex min-h-16 min-w-0 flex-1 items-start gap-3 rounded-2xl p-2 text-left"
                      >
                        <span
                          aria-hidden
                          className={`flex size-11 shrink-0 items-center sm:size-12 justify-center rounded-2xl font-display text-xl font-semibold transition-[rotate] duration-200 ease-salida group-hover/dish:-rotate-6 ${
                            dish.available ? "bg-maiz text-barro-deep" : "bg-line text-cacao-suave grayscale"
                          }`}
                        >
                          {dish.emoji || dish.name.slice(0, 1)}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="flex min-w-0 flex-col gap-1">
                            <span
                              className={`min-w-0 text-[1.05rem] leading-snug font-bold ${
                                dish.available ? "" : "text-cacao-suave line-through decoration-2 decoration-chile/60"
                              }`}
                            >
                              {dish.name}
                            </span>
                            <span
                              className={`font-display text-xl leading-none font-semibold tabular-nums ${
                                dish.available ? "text-barro-deep" : "text-cacao-suave"
                              }`}
                            >
                              {formatMXN(dish.priceCents)}
                            </span>
                          </span>
                          {dish.description ? (
                            <span className="line-clamp-2 text-sm leading-relaxed text-cacao-suave">{dish.description}</span>
                          ) : (
                            <span className="text-sm text-cacao-tenue italic">Sin descripción. Toca para agregar una.</span>
                          )}
                          {dish.available ? null : <span className="text-xs font-extrabold text-chile">Agotado hoy</span>}
                        </span>
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={dish.available}
                        aria-label={`${dish.name}: ${dish.available ? "disponible" : "agotado"}`}
                        onClick={() => toggle(dish.id)}
                        className="group inline-flex min-h-11 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 whitespace-nowrap disabled:cursor-progress"
                      >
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
                        <span className={`text-xs font-extrabold ${dish.available ? "text-cilantro" : "text-cacao-suave"}`}>
                          {dish.available ? "Hay" : "Agotado"}
                        </span>
                      </button>
                    </li>
                  ),
                )}
              </ul>
            </section>
          ))}
          <div className={`p-2 ${dishes.length > 0 ? "border-t border-dashed border-line" : ""}`}>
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
          </div>
        </div>

        {dishes.length === 0 ? (
          <p className="text-sm leading-relaxed text-cacao-suave">Agrega al menos un platillo para poder publicar.</p>
        ) : null}
      </div>

    </section>
  );
}

/** Dishes under their category, in the order categories first appear. */
function groupByCategory(dishes: Dish[]): { category: string; dishes: Dish[] }[] {
  const groups = new Map<string, Dish[]>();
  for (const dish of dishes) groups.set(dish.category, [...(groups.get(dish.category) ?? []), dish]);
  return [...groups].map(([category, list]) => ({ category, dishes: list }));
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
          <textarea
            name="description"
            defaultValue={dish?.description}
            rows={3}
            placeholder="Con crema y queso"
            className="field h-auto resize-y py-2.5"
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
