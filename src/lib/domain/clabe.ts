/** Weights Banxico uses for the CLABE check digit, repeating every three positions. */
const WEIGHTS = [3, 7, 1] as const;

/** Check digit for the first 17 digits of a CLABE. */
export function clabeCheckDigit(first17: string): number {
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += Number(first17[i]) * WEIGHTS[i % 3];
  return (10 - (sum % 10)) % 10;
}

export type ParsedClabe = { clabe: string; last4: string };

/**
 * An 18-digit CLABE with a valid check digit, or null. Spaces are ignored.
 * The caller stores `last4` and sends `clabe` to pey; it does not keep `clabe`.
 */
export function parseClabe(raw: string): ParsedClabe | null {
  const digits = raw.replace(/\s+/g, "");
  if (!/^[0-9]{18}$/.test(digits)) return null;
  if (Number(digits[17]) !== clabeCheckDigit(digits.slice(0, 17))) return null;
  return { clabe: digits, last4: digits.slice(-4) };
}
