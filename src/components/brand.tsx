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

const FLAG_COLORS = ["--color-rosa", "--color-cilantro", "--color-adobe", "--color-maiz-deep", "--color-chile"];

/** Bandera de papel picado de 68×54 con picos abajo y cortes (evenodd). */
const FLAG_PATH = (() => {
  let outline = "M0 0H68V46";
  for (let x = 68; x > 0; x -= 4) outline += `L${x - 2} ${x % 8 === 4 ? 46 : 52}L${x - 4} 46`;
  const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;
  const diamond = (x: number, y: number) => `M${x} ${y - 3}l3 3l-3 3l-3-3z`;
  return [
    outline + "Z",
    circle(34, 22, 8),
    circle(34, 7, 3.5),
    circle(34, 37, 3.5),
    circle(19, 22, 3.5),
    circle(49, 22, 3.5),
    diamond(9, 8),
    diamond(59, 8),
    diamond(9, 36),
    diamond(59, 36),
  ].join("");
})();

/** Guirnalda de papel picado a todo el ancho. Decorativa. */
export function PapelPicado({ id = "papel-picado", className = "" }: { id?: string; className?: string }) {
  return (
    <svg aria-hidden className={`block h-16 w-full ${className}`} preserveAspectRatio="xMidYMin slice">
      <defs>
        <pattern id={id} width="400" height="64" patternUnits="userSpaceOnUse">
          <line x1="0" y1="4" x2="400" y2="4" stroke="var(--color-cacao-tenue)" strokeWidth="1.5" />
          {FLAG_COLORS.map((color, i) => (
            <path
              key={color}
              d={FLAG_PATH}
              fill={`var(${color})`}
              fillRule="evenodd"
              transform={`translate(${i * 80 + 6} 4) rotate(${i % 2 ? 1.5 : -1.5} 34 0)`}
            />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="64" fill={`url(#${id})`} />
    </svg>
  );
}
