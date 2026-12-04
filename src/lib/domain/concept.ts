const MAX_CONCEPT = 40;

/** Payment concept shown in the payer's bank app. ASCII only, at most 40 characters. */
export function buildConcept(orderNumber: number, restaurantName: string, demo: boolean): string {
  const name = restaurantName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const text = `${demo ? "DEMO " : ""}Pa llevar ${orderNumber} ${name}`;
  return text.slice(0, MAX_CONCEPT).trim();
}

/** Numeric reference for pey: 1 to 7 digits, never "0". */
export function buildNumRef(orderNumber: number): string {
  return String(orderNumber % 10_000_000 || 1);
}
