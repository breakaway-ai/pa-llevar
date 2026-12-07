"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { browserDb } from "@/lib/db/client";

export function SignOutButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      onClick={() =>
        startTransition(async () => {
          await browserDb().auth.signOut();
          router.replace("/login");
          router.refresh();
        })
      }
      className="btn btn-secondary self-start"
    >
      {pending ? "Cerrando sesión…" : "Cerrar sesión"}
    </button>
  );
}
