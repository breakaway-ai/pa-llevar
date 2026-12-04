/**
 * Converts a WhatsApp id or phone string into the 10-digit Mexican number that
 * CoDi push notifications need. WhatsApp reports Mexican mobiles as
 * 52 + optional 1 + 10 digits. Returns null for anything else.
 */
export function toPhone10(waId: string): string | null {
  const digits = waId.replace(/\D/g, "");
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith("52")) return digits.slice(2);
  if (digits.length === 13 && digits.startsWith("521")) return digits.slice(3);
  return null;
}
