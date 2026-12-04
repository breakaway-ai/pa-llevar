export function BrandMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 ${className}`}
      aria-hidden
    >
      <circle cx="32" cy="32" r="32" fill="var(--color-barro)" />
      <path
        d="M26 15c.7 2 2.4 2 2.4 4s-1.7 2-2.4 4M35 13c.7 2 2.4 2 2.4 4s-1.7 2-2.4 4"
        fill="none"
        stroke="var(--color-maiz)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path d="M18 31h28l-2.3 13.2A7 7 0 0 1 36.8 51h-9.6a7 7 0 0 1-6.9-6.8L18 31z" fill="var(--color-papel)" />
      <path d="M16.5 31h31" stroke="var(--color-adobe)" strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M17.5 33.2h-3.2a2.7 2.7 0 0 0 0 5.4h3.2M46.5 33.2h3.2a2.7 2.7 0 0 1 0 5.4h-3.2"
        fill="none"
        stroke="var(--color-papel)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <ellipse cx="32" cy="37" rx="7" ry="2.3" fill="var(--color-maiz)" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={`font-display font-semibold tracking-tight ${className}`}>Pa&apos; llevar</span>;
}
