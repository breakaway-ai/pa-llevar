import { LoginForm } from "./login-form";

export const metadata = { title: "Entrar · Pa' llevar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-orange-50 px-6 py-12">
      <div className="w-full max-w-sm">
        <p className="text-center text-4xl">🥡</p>
        <h1 className="mt-2 text-center text-3xl font-bold text-orange-950">Pa&apos; llevar</h1>
        <p className="mt-1 text-center text-orange-900/70">Pedidos por WhatsApp, cobrados con CoDi</p>
        <LoginForm googleError={error === "google"} />
      </div>
    </main>
  );
}
