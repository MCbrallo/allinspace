/**
 * The canonical public origin of this deployment, sanitised.
 *
 * WHY THIS EXISTS. Four surfaces read NEXT_PUBLIC_SITE_URL directly and
 * interpolated it straight into a URL: robots.ts, sitemap.ts, layout.tsx
 * (metadataBase) and the country page JSON-LD. A trailing newline was
 * entered into the value in the Vercel production environment, and because
 * nothing trimmed it, production served:
 *
 *   Sitemap: https://allinspace.xyz\n/sitemap.xml
 *
 * which is a broken directive plus an orphan line, and the same corruption
 * reached the canonical tags and the structured data on all 208 country
 * pages. A single invisible character silently degraded every indexing
 * signal the site emits.
 *
 * The environment should of course be corrected, but the code must not be
 * the kind that can be broken by whitespace. Everything goes through here.
 */

const FALLBACK = 'https://allinspace.xyz';

/**
 * Normalise a candidate origin: strip surrounding whitespace of any kind
 * (including the newline that caused the incident), drop a trailing slash so
 * callers can always append a rooted path, and reject anything that is not a
 * usable absolute http(s) origin rather than propagating it.
 */
export function normaliseSiteUrl(raw: string | undefined | null): string {
    if (!raw) return FALLBACK;
    const cleaned = raw.trim().replace(/\/+$/, '');
    if (!cleaned) return FALLBACK;
    try {
        const u = new URL(cleaned);
        if (u.protocol !== 'https:' && u.protocol !== 'http:') return FALLBACK;
        // Rebuild from the parsed origin so stray path, query or fragment
        // cannot leak into a canonical tag.
        return u.origin;
    } catch {
        return FALLBACK;
    }
}

/** The sanitised site origin, with no trailing slash. */
export const SITE_URL = normaliseSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

/** Build an absolute URL for a rooted path such as `/sitemap.xml`. */
export function siteUrl(path = '/'): string {
    return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
