"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/pedidos", label: "Pedidos", icon: "🧾" },
  { href: "/menu", label: "Menú", icon: "📋" },
  { href: "/conversaciones", label: "Chats", icon: "💬" },
  { href: "/ventas", label: "Ventas", icon: "💰" },
  { href: "/clientes", label: "Clientes", icon: "👥" },
  { href: "/whatsapp", label: "WhatsApp", icon: "📱" },
];

export function PanelNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Secciones del panel"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-orange-200 bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-2xl">
        {LINKS.map((link) => {
          const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <li key={link.href} className="flex-1">
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-xs ${
                  active ? "font-semibold text-orange-700" : "text-stone-500"
                }`}
              >
                <span aria-hidden className="text-xl">
                  {link.icon}
                </span>
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
