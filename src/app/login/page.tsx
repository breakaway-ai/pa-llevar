import Link from "next/link";
import { BrandMark, Wordmark } from "@/components/brand";
import { IconBack } from "@/components/icons";
import { PublicFrame } from "@/components/ui";
import { LoginForm } from "./login-form";

export const metadata = { title: "Entrar · Pa' llevar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  return (
    <main className="flex flex-1 flex-col">
      <PublicFrame narrow>
        <div className="flex flex-col gap-6 py-4">
          <Link href="/" className="text-link inline-flex min-h-11 w-fit items-center gap-1 text-sm">
            <IconBack className="size-4" />
            Inicio
          </Link>
          <div className="flex flex-col items-center gap-2 text-center">
            <BrandMark size={64} />
            <h1 className="font-display text-4xl font-semibold tracking-tight text-barro-deep">
              <Wordmark />
            </h1>
            <p className="max-w-xs text-base leading-relaxed text-cacao-suave">
              Pedidos por WhatsApp, cobrados con CoDi. Entra al panel de tu fonda.
            </p>
          </div>
          <LoginForm initialError={error ? "No se pudo entrar. Intenta con tu correo y contraseña." : null} />
        </div>
      </PublicFrame>
    </main>
  );
}
