import { NextResponse } from 'next/server';

/* ──────────────────────────────────────────────────────────────
   /api/launches — upcoming orbital launches (Launch Library 2).
   The upstream API rate-limits hard, so a single global fetch is
   cached in-memory for 3h; the dossier filters it by country.

   Freshness guard · both the module cache and Next's data
   cache can resurrect a payload whose launches already happened.
   When the earliest NET sits more than 24h in the past we bypass
   every cache and refetch once with no-store; whatever we end up
   serving is filtered of launches more than 6h past and stamped
   with a truthful `fetchedAt`.
   ────────────────────────────────────────────────────────────── */

interface Launch {
    name: string;
    net: string;
    status: string;
    provider: string;
    pad: string;
    location: string;
    locationCC: string;
    lat: number | null;
    lng: number | null;
    /** Short mission summary · 1-3 sentences from LL2's
     *  `mission.description`. Empty string when LL2 omits it. */
    description: string;
    /** Mission orbit name (LEO, SSO, GEO …) when present. */
    orbit: string;
}

interface LaunchesPayload {
    results: Launch[];
    /** ISO timestamp of the real upstream fetch this data came from. */
    fetchedAt: string;
}

function toFiniteNumber(value: unknown): number | null {
    if (value === null || value === undefined) return null;
    const n = typeof value === 'number' ? value : parseFloat(String(value));
    return Number.isFinite(n) ? n : null;
}

/** Minimal shape of a Launch Library 2 upcoming entry, only the fields we use.
 *  Note · `mode=normal` does NOT ship info_urls / vid_urls, so we no
 *  longer pretend to extract them. */
interface LL2Launch {
    name?: string;
    net?: string;
    status?: { abbrev?: string; name?: string };
    launch_service_provider?: { name?: string };
    pad?: {
        name?: string;
        latitude?: string | number;
        longitude?: string | number;
        location?: { name?: string; country_code?: string };
    };
    /** Mission narrative · what the launch is carrying. */
    mission?: {
        name?: string;
        description?: string;
        orbit?: { name?: string };
    };
}

const CACHE: { ts: number; data: LaunchesPayload | null } = { ts: 0, data: null };
const TTL_MS = 3 * 60 * 60 * 1000;
/** Earliest NET older than this ⇒ the whole payload is stale junk. */
const STALE_NET_MS = 24 * 60 * 60 * 1000;
/** Launches more than this far past their NET are never served. A short
 *  grace tolerates clock skew and a rocket in its immediate launch window;
 *  anything older must not headline the strip with a 'T+' count-up. */
const PAST_GRACE_MS = 30 * 60 * 1000;

/** Epoch ms of the earliest parseable NET · null when none parse. */
function firstNetMs(results: Launch[]): number | null {
    for (const l of results) {
        const t = new Date(l.net).getTime();
        if (Number.isFinite(t)) return t;
    }
    return null;
}

/** True when the earliest launch in the set is more than 24h past. */
function looksStale(results: Launch[]): boolean {
    const first = firstNetMs(results);
    return first !== null && first < Date.now() - STALE_NET_MS;
}

/** Drop launches whose NET is more than 6h in the past. */
function dropPast(results: Launch[]): Launch[] {
    const cutoff = Date.now() - PAST_GRACE_MS;
    return results.filter(l => {
        const t = new Date(l.net).getTime();
        return !Number.isFinite(t) || t >= cutoff;
    });
}

/** One real fetch against LL2 · `noStore` bypasses Next's data cache
 *  (used by the staleness guard when the cached layer resurrected a
 *  payload of past launches). Returns null on any failure. */
async function fetchUpcoming(noStore: boolean): Promise<Launch[] | null> {
    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 13000);
        /* Launch Library 2 ceiling is 100 per page · grab the full
         * page so the Briefing tool never silently truncates the
         * near term feed. hide_recent_previous trims launches that
         * already happened, so the result is genuinely upcoming. */
        const res = await fetch(
            'https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=100&hide_recent_previous=true&mode=normal',
            {
                signal: ctrl.signal,
                headers: { 'User-Agent': 'AllInSpace-SpaceIntelligence/1.0' },
                ...(noStore
                    ? { cache: 'no-store' as const }
                    : { next: { revalidate: 10800 } }),
            },
        );
        clearTimeout(t);
        if (!res.ok) return null;
        const json = await res.json();
        const raw = (json as { results?: LL2Launch[] }).results || [];
        const results: Launch[] = raw.map((L) => ({
            name: L.name || 'Unnamed launch',
            net: L.net || '',
            status: L.status?.abbrev || L.status?.name || '',
            provider: L.launch_service_provider?.name || '',
            pad: L.pad?.name || '',
            location: L.pad?.location?.name || '',
            locationCC: L.pad?.location?.country_code || '',
            lat: toFiniteNumber(L.pad?.latitude),
            lng: toFiniteNumber(L.pad?.longitude),
            description: L.mission?.description ?? '',
            orbit: L.mission?.orbit?.name ?? '',
        }));
        /* Sort NET ascending · upstream usually ships in this order
         * but defensive against re-orderings. Entries without a NET
         * sink to the end since their countdown is meaningless. */
        results.sort((a, b) => {
            const ta = new Date(a.net).getTime();
            const tb = new Date(b.net).getTime();
            return (isFinite(ta) ? ta : Infinity) - (isFinite(tb) ? tb : Infinity);
        });
        return results;
    } catch {
        return null;
    }
}

export async function GET() {
    const now = Date.now();

    // Fast path · the module cache serves only while it is young AND its
    // earliest launch has not already happened. dropPast runs on every
    // serve so a launch that drifted past its NET since the cache was
    // written never headlines the strip with a 'T+' count-up.
    if (CACHE.data && now - CACHE.ts < TTL_MS && !looksStale(CACHE.data.results)) {
        return NextResponse.json({ ...CACHE.data, results: dropPast(CACHE.data.results) });
    }

    // First attempt rides Next's data cache (3h revalidate).
    let results = await fetchUpcoming(false);

    // Staleness guard · the data cache can resurrect a payload whose
    // launches are long past. One forced refetch, caches bypassed.
    if (results && looksStale(results)) {
        const fresh = await fetchUpcoming(true);
        if (fresh) results = fresh;
    }

    if (!results) {
        // Upstream down · serve the last real payload with its own
        // (truthful) fetchedAt rather than nothing.
        if (CACHE.data) {
            return NextResponse.json(
                { ...CACHE.data, results: dropPast(CACHE.data.results) },
            );
        }
        return NextResponse.json(
            { results: [], fetchedAt: new Date(now).toISOString() },
            { status: 502 },
        );
    }

    // Whatever survived the guard, never serve launches >6h past.
    const payload: LaunchesPayload = {
        results: dropPast(results),
        fetchedAt: new Date(now).toISOString(),
    };
    CACHE.data = payload;
    CACHE.ts = now;
    return NextResponse.json(payload, {
        headers: { 'Cache-Control': 'public, s-maxage=10800, stale-while-revalidate=43200' },
    });
}
