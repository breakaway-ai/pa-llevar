import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand";
import { PublicFrame } from "@/components/ui";
import { requireUser, restaurantFor } from "@/lib/auth";
import { OnboardingForm } from "./form";

export const metadata = { title: "Tu fonda · Pa' llevar" };

export default async function OnboardingPage() {
  const { userId } = await requireUser();
  if (await restaurantFor(userId)) redirect("/pedidos");

  return (
    <main className="flex flex-1 flex-col">
      <PublicFrame narrow>
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <BrandMark size={64} />
          <p className="eyebrow">Primera vez</p>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-barro-deep">Tu fonda</h1>
          <p className="max-w-xs text-base leading-relaxed text-cacao-suave">
            Es la primera vez. Con este nombre vas a ver pedidos, menú y WhatsApp.
          </p>
          <div className="w-full text-left">
            <OnboardingForm />
          </div>
        </div>
      </PublicFrame>
    </main>
  );
}
