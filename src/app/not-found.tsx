import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { PublicFrame } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col">
      <PublicFrame narrow>
        <div className="flex flex-col items-start gap-4 py-8">
          <BrandMark size={56} />
          <h1 className="font-display text-4xl font-semibold leading-tight text-barro-deep">No encontramos esa página</h1>
          <p className="text-base leading-relaxed text-cacao-suave">
            Puede que el enlace esté viejo. Vuelve al inicio o entra al panel de la fonda.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/" className="btn btn-primary">
              Ir al inicio
            </Link>
            <Link href="/login" className="btn btn-secondary">
              Entrar al panel
            </Link>
          </div>
        </div>
      </PublicFrame>
    </main>
  );
}
