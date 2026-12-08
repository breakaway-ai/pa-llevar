import Link from "next/link";
import { BrandMark, Wordmark } from "@/components/brand";
import { IconBack, IconCamera, IconChat, IconReceipt } from "@/components/icons";
import { PublicFrame } from "@/components/ui";
import { authCallbackUrl } from "@/lib/site-url";
import { LoginForm } from "./login-form";

export const metadata = { title: "Entrar · Pa' llevar" };

const puntos = [
  { Icon: IconCamera, texto: "Tu menú sale de una foto." },
  { Icon: IconChat, texto: "El bot toma los pedidos en WhatsApp." },
  { Icon: IconReceipt, texto: "Cobras con CoDi, sin terminal." },
];

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  const alta = (Array.isArray(params.alta) ? params.alta[0] : params.alta) === "1";
  return (
    <main className="flex flex-1 flex-col lg:grid lg:grid-cols-2">
      <aside className="hidden flex-col justify-between gap-10 bg-barro-deep p-12 text-papel lg:flex xl:p-16">
        <p className="flex items-center gap-3 text-2xl">
          <BrandMark size={48} />
          <Wordmark />
        </p>
        <div className="flex max-w-md flex-col gap-8">
          <p className="font-display text-section leading-tight font-semibold">
            Pedidos por WhatsApp, cobrados con CoDi.
          </p>
          <ul className="flex flex-col gap-4 text-lg">
            {puntos.map(({ Icon, texto }) => (
              <li key={texto} className="flex items-center gap-3">
                <Icon className="size-6 shrink-0 text-maiz" />
                {texto}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-maiz">Hecho en México para el Hackatón México 2026.</p>
      </aside>

      <PublicFrame narrow>
        <div className="flex flex-col gap-6 py-4">
          <Link href="/" className="text-link inline-flex min-h-11 w-fit items-center gap-1 text-sm">
            <IconBack className="size-4" />
            Inicio
          </Link>
          <div className="flex flex-col items-center gap-2 text-center lg:items-start lg:text-left">
            <BrandMark size={64} className="lg:hidden" />
            <h1 className="font-display text-title font-semibold tracking-tight text-barro-deep">
              <Wordmark className="lg:hidden" />
              <span className="hidden lg:inline">{alta ? "Crea tu cuenta" : "Entra a tu panel"}</span>
            </h1>
            <p className="max-w-xs text-base leading-relaxed text-cacao-suave lg:max-w-none">
              <span className="lg:hidden">Pedidos por WhatsApp, cobrados con CoDi. </span>
              {alta
                ? "Con tu correo. Después le pones nombre a tu fonda."
                : "Entra con el correo y la contraseña de tu fonda."}
            </p>
          </div>
          <LoginForm
            initialSignup={alta}
            emailRedirectTo={authCallbackUrl()}
            initialError={error ? "No se pudo entrar. Intenta con tu correo y contraseña." : null}
          />
        </div>
      </PublicFrame>
    </main>
  );
}
