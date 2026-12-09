import type { ReactNode } from "react";

type IconProps = { className?: string };

function Glyph({ className = "size-6", children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {children}
    </svg>
  );
}

export function IconReceipt({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M7 3.8h10a1 1 0 0 1 1 1V20l-2-1.15L14 20l-2-1.15L10 20l-2-1.15L6 20V4.8a1 1 0 0 1 1-1Z" />
      <path d="M9 8.2h6M9 12h6M9 15.5h3.5" />
    </Glyph>
  );
}

export function IconMenu({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M5 5.5h9.5M5 10h14M5 14.5h14M5 19h9" />
    </Glyph>
  );
}

export function IconChat({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M6 16.5 4.2 19.2A.8.8 0 0 0 5 20.5H17A3 3 0 0 0 20 17.5v-8A3 3 0 0 0 17 6.5H7A3 3 0 0 0 4 9.5v5a2 2 0 0 0 2 2Z" />
    </Glyph>
  );
}

export function IconChart({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M4.5 19.5h15" />
      <path d="M7.5 16.5v-4M12 16.5V7.5M16.5 16.5v-6.5" />
    </Glyph>
  );
}

export function IconPhone({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M8 4.8h3.2l1 3-1.8 1.1a9 9 0 0 0 4.7 4.7l1.1-1.8 3 1V16a1.6 1.6 0 0 1-1.7 1.6A12.4 12.4 0 0 1 6.4 6.5 1.6 1.6 0 0 1 8 4.8Z" />
    </Glyph>
  );
}

export function IconPeople({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <circle cx="9" cy="9" r="2.4" />
      <path d="M4.8 17.2c.6-2.2 2.2-3.3 4.2-3.3s3.6 1.1 4.2 3.3" />
      <circle cx="16" cy="9.2" r="1.9" />
      <path d="M15.2 13.9c1.5.2 2.7 1 3.3 2.6" />
    </Glyph>
  );
}

export function IconBack({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M14.5 5.5 8 12l6.5 6.5" />
    </Glyph>
  );
}

export function IconCamera({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M8.2 7.2 9.4 5.5h5.2l1.2 1.7H19a1.5 1.5 0 0 1 1.5 1.5v8.2A1.5 1.5 0 0 1 19 18.4H5a1.5 1.5 0 0 1-1.5-1.5V8.7A1.5 1.5 0 0 1 5 7.2h3.2Z" />
      <circle cx="12" cy="12.4" r="2.7" />
    </Glyph>
  );
}

export function IconBell({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M6.2 16.2h11.6l-1.2-1.8V10a4.6 4.6 0 0 0-9.2 0v4.4l-1.2 1.8Z" />
      <path d="M10 16.4a2 2 0 0 0 4 0" />
    </Glyph>
  );
}

export function IconPlus({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M12 5.5v13M5.5 12h13" />
    </Glyph>
  );
}

export function IconCard({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <rect x="3.5" y="6" width="17" height="12" rx="2" />
      <path d="M3.5 10h17M7 14.5h3" />
    </Glyph>
  );
}

export function IconBank({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M4 9.5 12 5l8 4.5M5.5 10v7M10 10v7M14 10v7M18.5 10v7M4 19.5h16" />
    </Glyph>
  );
}

export function IconPercent({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M18 6 6 18" />
      <circle cx="7.5" cy="7.5" r="2" />
      <circle cx="16.5" cy="16.5" r="2" />
    </Glyph>
  );
}

export function IconCheck({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </Glyph>
  );
}

export function IconSend({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M4.5 12 20 4.5 15.5 20l-3.5-6.5L4.5 12Z" />
      <path d="m12 13.5 3.5-3.5" />
    </Glyph>
  );
}

export function IconPause({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M9 6v12M15 6v12" />
    </Glyph>
  );
}

export function IconPlay({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M8 5.5v13l10.5-6.5L8 5.5Z" />
    </Glyph>
  );
}

export function IconEye({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M2.8 12S6.2 6.8 12 6.8 21.2 12 21.2 12 17.8 17.2 12 17.2 2.8 12 2.8 12Z" />
      <circle cx="12" cy="12" r="2.4" />
    </Glyph>
  );
}

export function IconEyeOff({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <path d="M4 5.2 19.2 20" />
      <path d="M9.2 6.9A9 9 0 0 1 12 6.8c5.8 0 9.2 5.2 9.2 5.2a16 16 0 0 1-3.1 3.4" />
      <path d="M6.2 8.4C4.2 9.8 2.8 12 2.8 12S6.2 17.2 12 17.2a9 9 0 0 0 3.2-.6" />
      <path d="M10.2 10.3a2.4 2.4 0 0 0 3.3 3.3" />
    </Glyph>
  );
}

export function IconGear({ className }: IconProps) {
  return (
    <Glyph className={className}>
      <circle cx="12" cy="12" r="2.8" />
      <path d="M12 3.8v2.1M12 18.1v2.1M20.2 12h-2.1M5.9 12H3.8M17.8 6.2l-1.5 1.5M7.7 16.3l-1.5 1.5M17.8 17.8l-1.5-1.5M7.7 7.7 6.2 6.2" />
      <circle cx="12" cy="12" r="6.1" />
    </Glyph>
  );
}
