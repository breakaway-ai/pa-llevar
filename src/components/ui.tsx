import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "./brand";
import { IconBack } from "./icons";

export function PublicFrame({
  children,
  narrow = false,
}: {
  children: ReactNode;
  narrow?: boolean;
}) {
  return (
    <>
      <div className="h-2 bg-barro" aria-hidden>
        <div className="h-full w-2/5 bg-maiz" />
      </div>
      <div
        className={`mx-auto flex w-full flex-1 flex-col px-5 py-6 md:py-10 ${
          narrow ? "max-w-md justify-center" : "max-w-lg md:max-w-5xl md:px-8"
        }`}
      >
        {children}
      </div>
    </>
  );
}

export function SiteFooter({ showPrivacy = true }: { showPrivacy?: boolean }) {
  return (
    <footer className="mt-4 flex flex-col gap-2 border-t border-line pt-5 text-sm leading-relaxed text-cacao-suave">
      <p>Hecho en México para el Hackatón México 2026.</p>
      {showPrivacy ? (
        <p>
          <Link href="/privacidad" className="text-link inline-flex min-h-11 items-center">
            Aviso de privacidad
          </Link>
        </p>
      ) : (
        <p>
          <Link href="/" className="text-link inline-flex min-h-11 items-center">
            Volver al inicio
          </Link>
        </p>
      )}
    </footer>
  );
}

export function PageHeader({ title, lede }: { title: string; lede?: string }) {
  return (
    <header className="flex flex-col gap-1.5">
      <h1 className="font-display text-[1.85rem] font-semibold leading-[1.12] tracking-tight text-barro-deep">{title}</h1>
      {lede ? <p className="text-base leading-relaxed text-cacao-suave">{lede}</p> : null}
    </header>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="alert">
      {children}
    </p>
  );
}

export function EmptyState({
  title,
  icon,
  children,
  action,
  compact = false,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  action?: { href: string; label: string };
  compact?: boolean;
}) {
  const Title = compact ? "p" : "h2";
  return (
    <section className="empty">
      <span className="flex size-14 items-center justify-center rounded-full bg-maiz text-barro" aria-hidden>
        {icon ?? <BrandMark size={36} />}
      </span>
      <Title className="font-display text-[1.55rem] font-semibold leading-tight text-barro-deep">{title}</Title>
      <div className="max-w-prose text-base leading-relaxed text-cacao-suave">{children}</div>
      {action ? (
        <Link href={action.href} className="btn btn-primary mt-1">
          {action.label}
        </Link>
      ) : null}
    </section>
  );
}

export function Stat({
  label,
  value,
  featured = false,
  className = "",
}: {
  label: string;
  value: string;
  featured?: boolean;
  className?: string;
}) {
  return (
    <div className={`card flex flex-col-reverse gap-1 p-4 ${featured ? "border-transparent bg-barro text-papel" : ""} ${className}`}>
      <dt className={`text-xs font-bold ${featured ? "text-maiz" : "text-cacao-suave"}`}>{label}</dt>
      <dd className="font-display text-[1.65rem] font-semibold leading-none tracking-tight tabular-nums">{value}</dd>
    </div>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-papel text-cacao shadow-card"
    >
      <IconBack className="size-5" />
    </Link>
  );
}

export function Avatar({ name }: { name: string }) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  const letters = parts.map((part) => part[0] ?? "").join("");
  return (
    <span
      aria-hidden
      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-maiz font-display text-base font-semibold text-barro-deep"
    >
      {(letters || "?").toUpperCase()}
    </span>
  );
}

/** A tel: link for a Mexican number shown in the panel. */
export function PhoneLink({ phone }: { phone: string }) {
  const digits = phone.replace(/\D/g, "");
  const href = `tel:+${digits.length === 10 ? `52${digits}` : digits}`;
  return (
    <a href={href} className="text-link inline-flex min-h-11 items-center text-sm font-semibold">
      {phone}
    </a>
  );
}
