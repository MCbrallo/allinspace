import { NextRequest, NextResponse } from 'next/server';
import { rateLimit, clientKey } from '@/lib/rateLimit';

/**
 * Server-side proxy for OpenStreetMap Nominatim search.
 *
 * Nominatim does not serve CORS to arbitrary browser origins, so a direct
 * client fetch fails. We relay the query server-side and respect the OSM
 * usage policy (one request per second per real user, identifying User-Agent).
 *
 * Source: https://operations.osmfoundation.org/policies/nominatim/
 */

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org/search';
const FETCH_TIMEOUT_MS = 6_000;
const MAX_RESULTS = 8;
/** Small per-query cache. Same query within a couple of minutes is common when
 *  a user opens, closes and reopens the search; let's not punish OSM for that. */
const CACHE_TTL_MS = 5 * 60 * 1_000;
const cache = new Map<string, { data: unknown; ts: number }>();

export async function GET(req: NextRequest) {
    const q = req.nextUrl.searchParams.get('q')?.trim() ?? '';
    if (!q || q.length < 2 || q.length > 200) {
        return NextResponse.json({ error: 'bad_query' }, { status: 400 });
    }

    // Per-user rate limit. The OSM policy is one req/sec; we cap at 30/min/IP.
    const limit = rateLimit(`nominatim:${clientKey(req)}`, 30, 60_000);
    if (!limit.allowed) {
        return NextResponse.json(
            { error: 'rate_limited', retryAfterSec: limit.retryAfterSec },
            { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
        );
    }

    const cacheKey = q.toLowerCase();
    const hit = cache.get(cacheKey);
    if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
        return NextResponse.json(hit.data, {
            headers: { 'Cache-Control': 'public, max-age=300' },
        });
    }
    // Cheap LRU-ish cap.
    if (cache.size > 500) {
        const oldest = [...cache.entries()].sort((a, b) => a[1].ts - b[1].ts).slice(0, 100);
        for (const [k] of oldest) cache.delete(k);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
        const url = `${NOMINATIM_BASE}?format=json&q=${encodeURIComponent(q)}&limit=${MAX_RESULTS}&addressdetails=0`;
        const res = await fetch(url, {
            signal: controller.signal,
            cache: 'no-store',
            headers: {
                // OSM policy: identify the application + a reachable URL.
                'User-Agent': 'ALL IN SPACE / space intelligence app (https://allinspace.xyz)',
                'Accept-Language': req.headers.get('accept-language') ?? 'en',
            },
        });
        if (!res.ok) {
            return NextResponse.json({ error: 'upstream_failed', status: res.status }, { status: 502 });
        }
        const data = await res.json();
        cache.set(cacheKey, { data, ts: Date.now() });
        return NextResponse.json(data, {
            headers: { 'Cache-Control': 'public, max-age=300' },
        });
    } catch (err) {
        return NextResponse.json(
            { error: 'fetch_failed', message: err instanceof Error ? err.message : 'unknown' },
            { status: 502 },
        );
    } finally {
        clearTimeout(timer);
    }
}
