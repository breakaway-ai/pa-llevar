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
      className="rounded-full border border-orange-200/60 px-3 py-1.5 text-sm text-orange-50"
    >
      Salir
    </button>
  );
}
