import { requireRestaurant } from "@/lib/auth";
import { BrandMark } from "@/components/brand";
import { peyMode } from "@/lib/env";
import { HeaderShortcuts, MockPayBanner, PanelNav } from "./panel-nav";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { restaurant } = await requireRestaurant();
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <header className="on-barro sticky top-0 z-30 border-b-4 border-maiz bg-barro-deep text-papel pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex w-full max-w-lg items-center gap-3 px-4 py-3 md:max-w-3xl lg:max-w-6xl lg:px-8 xl:max-w-7xl">
          <BrandMark size={42} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-maiz">Pa&apos; llevar</p>
            <p className="truncate font-display text-lg leading-tight font-semibold">{restaurant.name}</p>
          </div>
          <HeaderShortcuts />
        </div>
      </header>
      {peyMode() === "mock" ? <MockPayBanner /> : null}
      <div className="mx-auto w-full max-w-lg flex-1 md:max-w-3xl lg:grid lg:max-w-6xl lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-10 lg:px-8 xl:max-w-7xl">
        <PanelNav />
        <main className="min-w-0 px-4 pt-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:px-0 lg:pt-8 lg:pb-16">
          {children}
        </main>
      </div>
    </div>
  );
}
