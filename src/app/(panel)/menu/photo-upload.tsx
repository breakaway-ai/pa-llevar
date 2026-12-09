"use client";

import { useRef, useState, useTransition } from "react";
import { IconCamera, IconPlus } from "@/components/icons";
import { startBlankMenu, uploadMenuPhoto } from "./actions";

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
}: {
  hasMenu: boolean;
  canStartBlank: boolean;
  imageUrl: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [starting, startBlankTransition] = useTransition();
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

  function startBlank() {
    setError(null);
    startBlankTransition(async () => {
      const result = await startBlankMenu();
      if (!result.ok) setError(result.error);
    });
  }

  const preview = imageUrl || SAMPLE_MENU;

  return (
    <div className="flex flex-col gap-3">
      <div className="card w-full max-w-md overflow-hidden">
        <img src={preview} alt="Pizarrón de ejemplo, Fonda Doña Lupe, menú del día" className="block w-full" />
      </div>
      <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={onChange} />
      {hasMenu ? null : (
        <button
          type="button"
          disabled={pending || starting}
          aria-busy={pending}
          onClick={loadSample}
          className="btn btn-primary btn-lg w-full sm:w-auto sm:self-start"
        >
          <IconCamera className="size-6" />
          {pending ? "Leyendo el menú…" : "Cargar foto"}
        </button>
      )}
      <button
        type="button"
        disabled={pending || starting}
        aria-busy={hasMenu ? pending : undefined}
        onClick={() => input.current?.click()}
        className={hasMenu ? "btn btn-secondary btn-lg w-full sm:w-auto sm:self-start" : "text-link min-h-11 self-start text-sm"}
      >
        {hasMenu ? <IconCamera className="size-6" /> : null}
        {pending && hasMenu ? "Leyendo el menú…" : hasMenu ? "Subir otra foto" : "Elegir otra foto"}
      </button>
      {canStartBlank ? (
        <button
          type="button"
          disabled={pending || starting}
          aria-busy={starting}
          onClick={startBlank}
          className="btn btn-secondary btn-lg w-full sm:w-auto sm:self-start"
        >
          <IconPlus className="size-6" />
          Escribir el menú a mano
        </button>
      ) : null}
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
    </div>
  );
}
