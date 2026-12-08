/**
 * Public origin for auth emails and post-login redirects.
 *
 * Supabase only keeps `emailRedirectTo` when that exact URL is on the project's
 * Redirect URLs list. Otherwise the confirmation email falls back to the
 * dashboard Site URL, which is often still http://localhost:3000.
 *
 * A localhost value copied into the Vercel env is ignored when the deployment
 * has a real host (`VERCEL_PROJECT_PRODUCTION_URL` or `VERCEL_URL`).
 */

type Source = Record<string, string | undefined>;

function originFrom(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withProto);
    if (!url.hostname) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function isLocalHost(hostOrUrl: string): boolean {
  const origin = originFrom(hostOrUrl);
  if (!origin) return false;
  const hostname = new URL(origin).hostname;
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function onVercel(source: Source): boolean {
  return source.VERCEL === "1" || source.VERCEL_ENV === "production" || source.VERCEL_ENV === "preview";
}

/** Canonical public origin, or null when this process has no non-local host. */
export function publicSiteUrl(source: Source = process.env): string | null {
  const candidates = [source.NEXT_PUBLIC_SITE_URL, source.APP_URL, source.VERCEL_PROJECT_PRODUCTION_URL, source.VERCEL_URL];
  const origins = candidates.map((value) => (value ? originFrom(value) : null)).filter((value): value is string => !!value);
  const published = origins.find((origin) => !isLocalHost(origin));
  if (published) return published;
  if (onVercel(source)) return null;
  return origins[0] ?? null;
}

/** Where the confirmation email should land. Null when no public origin is configured. */
export function authCallbackUrl(source: Source = process.env): string | null {
  const site = publicSiteUrl(source);
  return site ? `${site}/auth/callback` : null;
}

/**
 * Origin for redirects out of a route handler. Prefers the canonical site so a
 * request whose URL is the platform's internal localhost does not send the
 * user there after they confirm their email.
 */
export function requestPublicOrigin(request: Request, source: Source = process.env): string {
  const canonical = publicSiteUrl(source);
  if (canonical) return canonical;
  const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwarded && !isLocalHost(forwarded)) {
    const origin = originFrom(proto ? `${proto}://${forwarded}` : forwarded);
    if (origin) return origin;
  }
  return new URL(request.url).origin;
}
