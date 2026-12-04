import { redirect } from "next/navigation";
import { requireUser, restaurantFor } from "@/lib/auth";
import { OnboardingForm } from "./form";

export const metadata = { title: "Tu fonda · Pa' llevar" };

export default async function OnboardingPage() {
  const { userId } = await requireUser();
  if (await restaurantFor(userId)) redirect("/pedidos");

  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-orange-50 px-6 py-12">
      <div className="w-full max-w-sm">
        <p className="text-center text-4xl">🌮</p>
        <h1 className="mt-2 text-center text-3xl font-bold text-orange-950">Tu fonda</h1>
        <p className="mt-1 text-center text-orange-900/70">
          Es la primera vez. Con este nombre vas a ver pedidos, menú y WhatsApp.
        </p>
        <OnboardingForm />
      </div>
    </main>
  );
}
