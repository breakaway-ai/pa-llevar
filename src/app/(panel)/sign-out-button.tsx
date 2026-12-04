"use client";

import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/db/client";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await browserDb().auth.signOut();
        router.replace("/login");
        router.refresh();
      }}
      className="inline-flex min-h-11 items-center rounded-full border border-maiz/80 px-3.5 text-sm font-bold text-papel"
    >
      Salir
    </button>
  );
}
