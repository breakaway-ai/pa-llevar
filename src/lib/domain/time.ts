export const BUSINESS_TZ = "America/Mexico_City";

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Calendar day (YYYY-MM-DD) in Mexico City for the given instant. */
export function businessDay(now: Date = new Date()): string {
  return dayFormat.format(now);
}

/**
 * First instant of a business day. Mexico City has had no daylight saving time
 * since 2022, so the offset is fixed.
 */
export function businessDayStart(day: string): Date {
  return new Date(`${day}T00:00:00-06:00`);
}

const timeFormat = new Intl.DateTimeFormat("es-MX", {
  timeZone: BUSINESS_TZ,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** Time of day in Mexico City, e.g. "1:05 p.m." */
export function formatTime(instant: Date | string): string {
  return timeFormat.format(typeof instant === "string" ? new Date(instant) : instant);
}

/** The business day `days` after (or before, if negative) the given one. */
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const dayLabelFormat = new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "short", day: "numeric" });

/** Short label for a business day, e.g. "sáb 5". */
export function formatDayLabel(day: string): string {
  return dayLabelFormat.format(new Date(`${day}T12:00:00Z`)).replace(".", "").replace(",", "");
}

const dateTimeFormat = new Intl.DateTimeFormat("es-MX", {
  timeZone: BUSINESS_TZ,
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** Day and time in Mexico City, e.g. "sábado, 5 de diciembre, 1:05 p.m." */
export function formatDateTime(instant: Date | string): string {
  return dateTimeFormat.format(typeof instant === "string" ? new Date(instant) : instant);
}

const longDayFormat = new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

/** Day heading in a chat: "Hoy", "Ayer" or e.g. "sábado 5 de diciembre". */
export function formatChatDay(instant: Date | string, now: Date = new Date()): string {
  const day = businessDay(typeof instant === "string" ? new Date(instant) : instant);
  const today = businessDay(now);
  if (day === today) return "Hoy";
  if (day === addDays(today, -1)) return "Ayer";
  return longDayFormat.format(new Date(`${day}T12:00:00Z`)).replace(",", "");
}

/** When a conversation last moved, for a list: the time today, "Ayer", or e.g. "sáb 5". */
export function formatChatStamp(instant: Date | string, now: Date = new Date()): string {
  const label = formatChatDay(instant, now);
  if (label === "Hoy") return formatTime(instant);
  return label === "Ayer" ? label : formatDayLabel(businessDay(typeof instant === "string" ? new Date(instant) : instant));
}
