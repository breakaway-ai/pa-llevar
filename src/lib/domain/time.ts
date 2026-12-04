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
