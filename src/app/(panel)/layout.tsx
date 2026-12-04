import { requireRestaurant } from "@/lib/auth";
import { BrandMark } from "@/components/brand";
import { PanelNav } from "./panel-nav";
import { SignOutButton } from "./sign-out-button";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { restaurant } = await requireRestaurant();
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <header className="on-barro sticky top-0 z-20 border-b-4 border-maiz bg-barro-deep text-papel pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex w-full max-w-lg items-center gap-3 px-4 py-3">
          <BrandMark size={42} />
          <div className="min-w-0 flex-1">
            <p className="text-[0.68rem] font-extrabold tracking-[0.16em] text-maiz uppercase">Pa&apos; llevar</p>
            <p className="truncate font-display text-lg leading-tight font-semibold">{restaurant.name}</p>
          </div>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pt-5 pb-[calc(7.75rem+env(safe-area-inset-bottom))]">
        {children}
      </main>
      <PanelNav />
    </div>
  );
}
