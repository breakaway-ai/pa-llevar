const mxn = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 125050 -> "$1,250.50" */
export function formatMXN(cents: number): string {
  return `$${mxn.format(cents / 100)}`;
}

/** Centavos to the peso amount the pey API expects. */
export function centsToPesos(cents: number): number {
  return Math.round(cents) / 100;
}

/** Peso amount from the pey API to centavos. */
export function pesosToCents(pesos: number): number {
  return Math.round(pesos * 100);
}
