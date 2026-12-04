import { requireRestaurant } from "@/lib/auth";
import { PanelNav } from "./panel-nav";
import { SignOutButton } from "./sign-out-button";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { restaurant } = await requireRestaurant();
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-orange-50 text-stone-900">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-orange-700 px-4 py-3 text-white">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-widest text-orange-100">Pa&apos; llevar</p>
          <p className="truncate text-lg font-semibold">{restaurant.name}</p>
        </div>
        <SignOutButton />
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-28 pt-4">{children}</main>
      <PanelNav />
    </div>
  );
}
