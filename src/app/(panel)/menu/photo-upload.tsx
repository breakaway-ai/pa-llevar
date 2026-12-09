"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { IconCamera, IconPlus } from "@/components/icons";
import { discardMenu, startBlankMenu, uploadMenuPhoto } from "./actions";
import { PublishMenu } from "./menu-editor";

const MAX_SIDE = 1600;
/** Chalkboard anyone can load without looking for a photo. It does not publish a menu by itself. */
const SAMPLE_MENU = "/menu/ejemplo-fonda.jpg";

/** Phone photos are several MB; a 1600 px JPEG is plenty to read a menu and uploads fast. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No se pudo leer la foto"))), "image/jpeg", 0.82),
  );
}

export function PhotoUpload({
  hasMenu,
  canStartBlank,
  imageUrl,
  header,
  children,
  menuId = null,
  menuStatus = "draft",
  canPublish = false,
}: {
  hasMenu: boolean;
  canStartBlank: boolean;
  imageUrl: string | null;
  header: ReactNode;
  children: ReactNode;
  menuId?: string | null;
  menuStatus?: "live" | "old" | "draft";
  canPublish?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [starting, startBlankTransition] = useTransition();
  const [deleting, startDelete] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function send(file: File) {
    setError(null);
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set("photo", new File([await shrink(file)], "menu.jpg", { type: "image/jpeg" }));
        const result = await uploadMenuPhoto(formData);
        if (!result.ok) setError(result.error);
      } catch {
        setError("No se pudo subir la foto. Intenta de nuevo.");
      }
    });
  }

  function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) send(file);
  }

  function loadSample() {
    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(SAMPLE_MENU);
        if (!response.ok) throw new Error("missing sample");
        const blob = await response.blob();
        const formData = new FormData();
        formData.set(
          "photo",
          new File([await shrink(new File([blob], "ejemplo-fonda.jpg", { type: blob.type || "image/jpeg" }))], "menu.jpg", {
            type: "image/jpeg",
          }),
        );
        const result = await uploadMenuPhoto(formData);
        if (!result.ok) setError(result.error);
      } catch {
        setError("No se pudo abrir la foto de ejemplo. Intenta de nuevo.");
      }
    });
  }

  function discard() {
    setError(null);
    startDelete(async () => {
      const result = await discardMenu();
      if (!result.ok) setError(result.error);
      else setConfirmDelete(false);
    });
  }

  function startBlank() {
    setError(null);
    startBlankTransition(async () => {
      const result = await startBlankMenu();
      if (!result.ok) setError(result.error);
    });
  }

  const preview = imageUrl || SAMPLE_MENU;
  function renderActions() {
    return (
    <>
      {hasMenu && menuId ? <PublishMenu menuId={menuId} status={menuStatus} canPublish={canPublish} /> : null}
      {hasMenu ? null : (
        <button
          type="button"
          disabled={pending || starting || deleting}
          aria-busy={pending}
          onClick={loadSample}
          className="btn btn-primary btn-lg w-full"
        >
          <IconCamera className="size-6" />
          {pending ? "Leyendo el menú…" : "Cargar foto"}
        </button>
      )}
      <button
        type="button"
        disabled={pending || starting || deleting}
        aria-busy={hasMenu ? pending : undefined}
        onClick={() => input.current?.click()}
        className={hasMenu ? "btn btn-secondary btn-lg w-full" : "text-link min-h-11 self-start text-sm"}
      >
        {hasMenu ? <IconCamera className="size-6" /> : null}
        {pending && hasMenu ? "Leyendo el menú…" : hasMenu ? "Subir otra foto" : "Elegir otra foto"}
      </button>
      {hasMenu && confirmDelete ? (
        <div className="card flex flex-col gap-2 p-3">
          <p className="font-extrabold text-barro-deep">¿Borrar este menú?</p>
          <p className="text-sm leading-relaxed text-cacao-suave">
            Deja de estar a la venta. Los pedidos que ya se hicieron se quedan.
          </p>
          <button
            type="button"
            onClick={discard}
            disabled={deleting}
            aria-busy={deleting}
            className="btn btn-danger w-full"
          >
            {deleting ? "Borrando…" : "Sí, borrar"}
          </button>
          <button type="button" onClick={() => setConfirmDelete(false)} disabled={deleting} className="btn btn-ghost w-full">
            Cancelar
          </button>
        </div>
      ) : hasMenu ? (
        <button
          type="button"
          disabled={pending || starting || deleting}
          onClick={() => setConfirmDelete(true)}
          className="btn btn-danger w-full"
        >
          Borrar menú
        </button>
      ) : null}
      {canStartBlank ? (
        <button
          type="button"
          disabled={pending || starting || deleting}
          aria-busy={starting}
          onClick={startBlank}
          className="btn btn-secondary btn-lg w-full"
        >
          <IconPlus className="size-6" />
          Escribir el menú a mano
        </button>
      ) : null}
    </>
    );
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_7.75rem] items-start gap-x-3 gap-y-5 sm:grid-cols-[minmax(0,1fr)_11rem] lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:gap-x-8">
      <div className="col-start-1 row-start-1 min-w-0">{header}</div>
      <div className="col-start-2 row-start-1 lg:row-span-2">
        <div className="lg:sticky lg:top-24">
        <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={onChange} />
        <div className="card overflow-hidden">
          <img
            src={preview}
            alt="Pizarrón de ejemplo, Fonda Doña Lupe, menú del día"
            className="block aspect-[3/4] w-full object-cover object-top lg:aspect-[4/5] lg:max-h-[32rem]"
          />
        </div>
        <div className="mt-3 hidden flex-col gap-2 lg:flex">{renderActions()}</div>
        </div>
      </div>
      <div className="col-span-2 flex min-w-0 flex-col gap-4 lg:col-span-1 lg:col-start-1">
        <div className="flex flex-col gap-2 lg:hidden">{renderActions()}</div>
        {pending ? (
          <p className="text-sm font-semibold text-cacao-suave" aria-live="polite">
            Estoy sacando platillos y precios. Tarda unos segundos.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="alert">
            {error}
          </p>
        ) : null}
        {children}
      </div>
    </div>
  );
}
