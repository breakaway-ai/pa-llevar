"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconChart, IconChat, IconGear, IconMenu, IconPeople, IconPhone, IconReceipt } from "@/components/icons";

/** `phone: false` keeps a link out of the phone bar; it lives in the header there (WhatsApp is a one-time setup). */
const LINKS = [
  { href: "/pedidos", label: "Pedidos", Icon: IconReceipt, phone: true },
  { href: "/menu", label: "Menú", Icon: IconMenu, phone: true },
  { href: "/conversaciones", label: "Chats", Icon: IconChat, phone: true },
  { href: "/ventas", label: "Ventas", Icon: IconChart, phone: true },
  { href: "/clientes", label: "Clientes", Icon: IconPeople, phone: true },
  { href: "/whatsapp", label: "WhatsApp", Icon: IconPhone, phone: false },
  { href: "/ajustes", label: "Ajustes", Icon: IconGear, phone: false },
];

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function PanelNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Secciones del panel"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-papel pb-[env(safe-area-inset-bottom)] lg:sticky lg:top-18 lg:inset-x-auto lg:bottom-auto lg:self-start lg:border-t-0 lg:bg-transparent lg:pt-8 lg:pb-0"
    >
      <ul className="mx-auto flex w-full max-w-lg md:max-w-3xl lg:max-w-none lg:flex-col lg:gap-1">
        {LINKS.map(({ href, label, Icon, phone }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href} className={`min-w-0 flex-1 lg:flex-none ${phone ? "" : "hidden lg:block"}`}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`group flex min-h-16 flex-col items-center justify-center gap-1 px-0.5 text-xs leading-none whitespace-nowrap transition-colors duration-150 lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:rounded-2xl lg:px-3 lg:text-base ${
                  active
                    ? "font-extrabold text-barro lg:bg-maiz lg:text-barro-deep"
                    : "font-semibold text-cacao-suave hover:text-barro-deep lg:hover:bg-papel"
                }`}
              >
                <span
                  className={`flex h-8 w-12 items-center justify-center rounded-full transition-[background-color,transform] duration-150 group-active:scale-90 lg:size-auto lg:bg-transparent ${
                    active ? "bg-maiz text-barro-deep" : ""
                  }`}
                >
                  <Icon className="size-5.5 lg:size-5" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Ajustes on phones, where the bottom bar keeps five items; WhatsApp is reached from Ajustes. Hidden from lg, where the rail has both. */
export function HeaderShortcuts() {
  const pathname = usePathname();
  return LINKS.filter((l) => l.href === "/ajustes").map(({ href, label, Icon }) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        aria-label={label}
        aria-current={active ? "page" : undefined}
        className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors duration-150 lg:hidden ${
          active ? "border-maiz bg-maiz text-barro-deep" : "border-maiz/60 text-papel hover:bg-barro"
        }`}
      >
        <Icon className="size-5" />
      </Link>
    );
  });
}

/** Shown under the header on Pedidos only, where «Simular pago CoDi» lives. */
export function MockPayBanner() {
  if (!usePathname().startsWith("/pedidos")) return null;
  return (
    <p className="border-b border-line bg-maiz text-sm font-semibold text-maiz-deep">
      <span className="mx-auto block w-full max-w-lg px-4 py-2.5 md:max-w-3xl lg:max-w-6xl lg:px-8 xl:max-w-7xl">
        <strong className="font-extrabold">Modo de pago simulado.</strong> «Simular pago CoDi» confirma el cobro sin banco.
      </span>
    </p>
  );
}
