"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconChart, IconChat, IconMenu, IconPeople, IconPhone, IconReceipt } from "@/components/icons";

const LINKS = [
  { href: "/pedidos", label: "Pedidos", Icon: IconReceipt },
  { href: "/menu", label: "Menú", Icon: IconMenu },
  { href: "/conversaciones", label: "Chats", Icon: IconChat },
  { href: "/ventas", label: "Ventas", Icon: IconChart },
  { href: "/clientes", label: "Clientes", Icon: IconPeople },
  { href: "/whatsapp", label: "WhatsApp", Icon: IconPhone },
];

export function PanelNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Secciones del panel"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-papel pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex w-full max-w-lg">
        {LINKS.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="min-w-0 flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 px-0.5 text-[0.65rem] leading-none whitespace-nowrap ${
                  active ? "font-extrabold text-barro" : "font-semibold text-cacao-suave"
                }`}
              >
                <span className={`flex size-7 items-center justify-center rounded-full ${active ? "bg-maiz text-barro-deep" : ""}`}>
                  <Icon className="size-5" />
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
