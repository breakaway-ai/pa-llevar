/** The shared jury account. Its WhatsApp stays connected. */
export const DEMO_ACCOUNT_EMAIL = "hackatonmx@test.com";

export function isDemoAccount(email: string | null | undefined): boolean {
  return email?.trim().toLowerCase() === DEMO_ACCOUNT_EMAIL;
}
