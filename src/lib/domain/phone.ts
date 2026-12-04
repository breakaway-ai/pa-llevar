/**
 * Converts a WhatsApp id into the 10-digit Mexican number that CoDi push
 * notifications need. WhatsApp ids always carry the country code, and Mexican
 * mobiles come as 52 + optional 1 + 10 digits. Returns null for anything else:
 * a bare 10-digit id is a foreign number (e.g. Denmark, 45 + 8 digits), and
 * charging it would send the request to some unrelated Mexican phone.
 */
export function toPhone10(waId: string): string | null {
  const digits = waId.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("52")) return digits.slice(2);
  if (digits.length === 13 && digits.startsWith("521")) return digits.slice(3);
  return null;
}
