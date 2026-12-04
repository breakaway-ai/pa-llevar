"use client";

import { useRef, useState, useTransition } from "react";
import { uploadMenuPhoto } from "./actions";

const MAX_SIDE = 1600;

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

export function PhotoUpload({ hasMenu }: { hasMenu: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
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

  return (
    <div className="flex flex-col gap-2">
      <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={onChange} />
      <button
        type="button"
        disabled={pending}
        onClick={() => input.current?.click()}
        className="flex h-16 items-center justify-center gap-3 rounded-2xl bg-orange-700 text-lg font-semibold text-white shadow-sm disabled:opacity-70"
      >
        <span aria-hidden className="text-2xl">
          📷
        </span>
        {pending ? "Leyendo el menú…" : hasMenu ? "Subir otra foto del menú" : "Subir foto del menú"}
      </button>
      {pending ? (
        <p className="text-center text-sm text-stone-600">Estoy sacando platillos y precios. Tarda unos segundos.</p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
    </div>
  );
}
