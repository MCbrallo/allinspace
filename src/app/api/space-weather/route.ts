import { NextRequest, NextResponse } from 'next/server';
import { rateLimit, clientKey } from '@/lib/rateLimit';

/**
 * Server-side proxy for NOAA Space Weather Prediction Center JSON feeds.
 *
 * NOAA SWPC does not serve CORS headers for these endpoints, so a direct
 * browser fetch fails silently. The widget calls us instead, and we relay
 * the two feeds together to halve the round-trips.
 *
 * Source: NOAA SWPC (public domain): https://www.swpc.noaa.gov/products/
 */

const KP_URL = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json';
const XRAY_URL = 'https://services.swpc.noaa.gov/json/goes/primary/xrays-7-day.json';

const FETCH_TIMEOUT_MS = 8_000;
/** SWPC publishes every few minutes; 90 s of stale-while-fresh is plenty. */
const CACHE_TTL_MS = 90_000;

/**
 * SWPC ships the X-ray feed at one-minute resolution over 7 days
 * (~20k records, ~4 MB raw). The UI only reads the most recent flux of the
 * primary 0.1-0.8 nm band; nothing consumes the 0.05-0.4 nm band or the deep
 * history. We keep a short recent tail of the primary band so the response is
 * a few KB instead of multiple MB while the widget logic stays untouched.
 */
const XRAY_TAIL = 48;
const XRAY_PRIMARY_BAND = '0.1-0.8nm';

interface XrayPoint {
    time_tag: string;
    flux: number;
    energy: string;
}

interface Payload {
    kp: unknown;
    xray: XrayPoint[];
    fetchedAt: number;
}

/**
 * Reduce the raw X-ray feed to a small recent slice of the primary band.
 * Falls back to the whole series (still tail-trimmed) if the expected band is
 * absent, so the widget never receives an empty array.
 */
function trimXray(raw: unknown): XrayPoint[] {
    const all = Array.isArray(raw) ? (raw as Record<string, unknown>[]) : [];
    const primary = all.filter(r => r && r.energy === XRAY_PRIMARY_BAND);
    const source = primary.length > 0 ? primary : all;
    return source.slice(-XRAY_TAIL).map(r => ({
        time_tag: String(r.time_tag ?? ''),
        flux: Number(r.flux),
        energy: String(r.energy ?? ''),
    }));
}

let cache: { data: Payload; ts: number } | null = null;

async function fetchJson(url: string): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            cache: 'no-store',
            headers: { 'User-Agent': 'ALL IN SPACE (https://allinspace.xyz)' },
        });
        if (!res.ok) throw new Error(`NOAA ${res.status}`);
        return res.json();
    } finally {
        clearTimeout(timer);
    }
}

export async function GET(req: NextRequest) {
    const limit = rateLimit(`space-weather:${clientKey(req)}`, 60, 60_000);
    if (!limit.allowed) {
        return NextResponse.json(
            { error: 'rate_limited', retryAfterSec: limit.retryAfterSec },
            { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
        );
    }

    const now = Date.now();
    if (cache && now - cache.ts < CACHE_TTL_MS) {
        return NextResponse.json(cache.data, {
            headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=120' },
        });
    }

    try {
        const [kp, xray] = await Promise.all([fetchJson(KP_URL), fetchJson(XRAY_URL)]);
        const data: Payload = { kp, xray: trimXray(xray), fetchedAt: now };
        cache = { data, ts: now };
        return NextResponse.json(data, {
            headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=120' },
        });
    } catch (err) {
        // Serve stale cache if upstream blew up so the widget never goes blank.
        if (cache) {
            return NextResponse.json(cache.data, {
                headers: { 'Cache-Control': 'public, max-age=10', 'X-Stale': '1' },
            });
        }
        return NextResponse.json(
            { error: 'upstream_failed', message: err instanceof Error ? err.message : 'unknown' },
            { status: 502 },
        );
    }
}
