import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "./brand";
import { IconBack } from "./icons";

export function PublicFrame({
  children,
  narrow = false,
  padBottom = true,
}: {
  children: ReactNode;
  narrow?: boolean;
  /** Falso cuando el pie va fuera del frame (ancho completo). */
  padBottom?: boolean;
}) {
  return (
    <>
      <div
        className={`mx-auto flex w-full flex-1 flex-col px-5 md:px-8 ${
          padBottom ? "py-6 md:py-10" : "pt-6 md:pt-10"
        } ${narrow ? "max-w-md justify-center" : "max-w-6xl"}`}
      >
        {children}
      </div>
    </>
  );
}

export function SiteFooter({ showPrivacy = true }: { showPrivacy?: boolean }) {
  return (
    <footer className="mt-4 w-full border-t border-line">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-5 pt-5 pb-6 text-sm leading-relaxed text-cacao-suave sm:flex-row sm:items-center sm:justify-between sm:gap-6 md:px-8 md:pb-10">
        <p className="flex items-center gap-2.5">
          <BrandMark size={28} />
          Hecho en México para el Hackatón México 2026.
        </p>
        <p className="flex flex-wrap items-center gap-x-5">
          <a
            href="https://github.com/breakaway-ai/pa-llevar"
            className="text-link inline-flex min-h-11 items-center"
            target="_blank"
            rel="noreferrer"
          >
            Ver el código
          </a>
          {showPrivacy ? (
            <Link href="/privacidad" className="text-link inline-flex min-h-11 items-center">
              Aviso de privacidad
            </Link>
          ) : (
            <Link href="/" className="text-link inline-flex min-h-11 items-center">
              Volver al inicio
            </Link>
          )}
        </p>
      </div>
    </footer>
  );
}

/** Anterior / Siguiente for a server-rendered list. Hidden when everything fits on one page. */
export function Pager({
  page,
  pages,
  href,
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
}) {
  if (pages <= 1) return null;
  const prev = page > 1;
  const next = page < pages;
  const idle = "btn btn-secondary pointer-events-none opacity-50";
  return (
    <nav aria-label="Páginas" className="flex items-center justify-between gap-3">
      {prev ? (
        <Link href={href(page - 1)} rel="prev" className="btn btn-secondary">
          Anterior
        </Link>
      ) : (
        <span className={idle} aria-disabled="true">
          Anterior
        </span>
      )}
      <p className="text-center text-sm font-bold text-cacao-suave tabular-nums">
        Página {page} de {pages}
      </p>
      {next ? (
        <Link href={href(page + 1)} rel="next" className="btn btn-secondary">
          Siguiente
        </Link>
      ) : (
        <span className={idle} aria-disabled="true">
          Siguiente
        </span>
      )}
    </nav>
  );
}

export function PageHeader({ title, lede, badge }: { title: string; lede?: string; badge?: ReactNode }) {
  return (
    <header className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="font-display text-title font-semibold tracking-tight text-barro-deep">{title}</h1>
        {badge}
      </div>
      {lede ? <p className="max-w-[60ch] text-base leading-relaxed text-cacao-suave">{lede}</p> : null}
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
    <div
      className={`card flex flex-col-reverse justify-end gap-1.5 p-4 md:p-5 ${
        featured ? "on-barro border-transparent bg-barro-deep text-papel" : ""
      } ${className}`}
    >
      <dt className={`text-sm font-bold ${featured ? "text-maiz" : "text-cacao-suave"}`}>{label}</dt>
      <dd className={`font-display font-semibold tracking-tight tabular-nums ${featured ? "text-[2.5rem] leading-none" : "text-figure"}`}>
        {value}
      </dd>
    </div>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="tap inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-papel text-cacao"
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
