"use client";

import { useRef, useState, useTransition } from "react";
import { IconSend } from "@/components/icons";
import { sendOwnerMessage } from "../actions";

/** Where the owner writes to the customer. Enter sends, Shift+Enter breaks the line. */
export function Composer({ customerId }: { customerId: string }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const box = useRef<HTMLTextAreaElement>(null);

  function send() {
    const body = text.trim();
    if (!body || pending) return;
    setError(null);
    startTransition(async () => {
      const result = await sendOwnerMessage(customerId, body);
      if (result.ok) setText("");
      else setError(result.error);
      box.current?.focus();
    });
  }

  return (
    <form
      className="border-t border-line bg-papel px-3 pt-3 pb-3"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      {error ? (
        <p role="alert" className="alert mb-2 text-sm">
          {error}
        </p>
      ) : null}
      <div className="flex items-end gap-2">
        <label htmlFor="composer" className="sr-only">
          Escribe un mensaje
        </label>
        <textarea
          id="composer"
          ref={box}
          rows={1}
          value={text}
          maxLength={4096}
          placeholder="Escribe un mensaje"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          className="field field-sizing-content h-auto max-h-36 min-h-12 flex-1 resize-none py-2.5"
        />
        <button
          type="submit"
          disabled={pending || !text.trim()}
          aria-label={pending ? "Enviando" : "Enviar"}
          className="btn btn-primary size-12 shrink-0 rounded-full p-0"
        >
          <IconSend className="size-5" />
        </button>
      </div>
    </form>
  );
}
