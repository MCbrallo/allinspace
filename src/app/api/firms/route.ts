import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { rateLimit, clientKey } from '@/lib/rateLimit';
import { ageLabel } from '@/lib/freshness';
import { firmsCodeForIso3 } from '@/lib/firmsCountries';

/* ══════════════════════════════════════════════════════════════
   NASA FIRMS active-fire counts — server-side proxy with cache

   Counts thermal-anomaly (active fire) detections over a country in
   the last N days from NASA FIRMS (Fire Information for Resource
   Management System · LANCE / ESDIS). The official country CSV API is

     https://firms.modaps.eosdis.nasa.gov/api/country/csv/<KEY>/<SRC>/<ISO3>/<days>

   and it requires a free MAP_KEY. This route reads that key from
   process.env.FIRMS_MAP_KEY ONLY · it is never serialised into any
   client payload, so it cannot leak into the JS bundle.

   ── OWNER ACTION REQUIRED ──────────────────────────────────────
   To enable real fire counts, request a free MAP_KEY from
     https://firms.modaps.eosdis.nasa.gov/api/map_key/
   and set it as the FIRMS_MAP_KEY environment variable (e.g. in
   .env.local · NOT committed). Until then this route returns a clear
   { status: 'not-configured' } at HTTP 200 and the UI shows an honest
   "fire data not configured" state · it never fabricates a count.

   Honest-data contract · the route only ever returns:
     · { status: 'ok', count, … }            real count (count may be 0)
     · { status: 'not-configured' }          no MAP_KEY provisioned
     · { status: 'coverage-unavailable' }    FIRMS has no extent for iso3
     · { status: 'unavailable' }             FIRMS did not respond / errored
   A real zero is a genuine answer (status 'ok', count 0); it is kept
   visually distinct from every no-data case downstream.
   ══════════════════════════════════════════════════════════════ */

export const maxDuration = 30;

interface FirmsResult {
    status: 'ok';
    count: number;
    days: number;
    source: string;
    iso3: string;
    firmsCode: string;
    acqWindow: { from: string; to: string };
    fetchedAt: string;
    /** True when we are serving a cached count rather than a fresh fetch
     *  (e.g. upstream rate-limited us this minute). */
    partial: boolean;
    ageLabel?: string | null;
}

interface CacheEntry { ts: number; count: number; from: string; to: string; source: string }

const CACHE_DIR = path.join(process.cwd(), '.cache', 'firms');
const memCache = new Map<string, CacheEntry>();
const FRESH_MS = 30 * 60 * 1000; // FIRMS NRT refreshes a few times a day; 30 min is plenty

/** VIIRS NOAA-20 near-real-time is the default fire source · 375 m,
 *  the same mission the EO fire layer paints. Only allow the curated
 *  NRT sources so an arbitrary value can never reach the upstream URL. */
const VALID_SOURCES = new Set([
    'VIIRS_NOAA20_NRT',
    'VIIRS_SNPP_NRT',
    'MODIS_NRT',
]);
const DEFAULT_SOURCE = 'VIIRS_NOAA20_NRT';

/** ISO date (YYYY-MM-DD) for `daysBack` days before today, UTC. */
function utcIsoDaysAgo(daysBack: number): string {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - daysBack);
    return d.toISOString().slice(0, 10);
}

async function readDiskCache(key: string): Promise<CacheEntry | null> {
    try {
        const raw = await fs.readFile(path.join(CACHE_DIR, `${key}.json`), 'utf8');
        const e = JSON.parse(raw) as CacheEntry;
        return Number.isFinite(e?.count) ? e : null;
    } catch { return null; }
}

async function storeCache(key: string, entry: CacheEntry): Promise<void> {
    memCache.set(key, entry);
    try {
        await fs.mkdir(CACHE_DIR, { recursive: true });
        await fs.writeFile(path.join(CACHE_DIR, `${key}.json`), JSON.stringify(entry));
    } catch { /* disk optional — memory cache still holds it */ }
}

async function getCached(key: string): Promise<CacheEntry | null> {
    return memCache.get(key) || (await readDiskCache(key));
}

/** Count CSV data rows · the first line is the header, blank lines drop. */
function countCsvRows(text: string): number {
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length <= 1) return 0; // header only (or empty) → zero detections
    return lines.length - 1;
}

export async function GET(request: Request) {
    const rl = rateLimit(`firms:${clientKey(request)}`, 60, 60_000);
    if (!rl.allowed) {
        return NextResponse.json(
            { error: 'Rate limit exceeded. Please slow down.' },
            { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
        );
    }

    const { searchParams } = new URL(request.url);
    const iso3 = (searchParams.get('iso3') || '').toUpperCase();
    const srcParam = searchParams.get('src') || DEFAULT_SOURCE;
    const source = VALID_SOURCES.has(srcParam) ? srcParam : DEFAULT_SOURCE;
    const daysRaw = parseInt(searchParams.get('days') || '1', 10);
    const days = Number.isFinite(daysRaw) ? Math.min(7, Math.max(1, daysRaw)) : 1;

    if (!/^[A-Z]{3}$/.test(iso3)) {
        return NextResponse.json({ error: 'Invalid iso3' }, { status: 400 });
    }

    /* No key provisioned → honest, non-error not-configured state. The UI
     * shows "fire data not configured", never a fabricated number. */
    const key = process.env.FIRMS_MAP_KEY;
    if (!key) {
        return NextResponse.json(
            { status: 'not-configured', iso3, days },
            { status: 200, headers: { 'Cache-Control': 'no-store' } },
        );
    }

    /* FIRMS has no published extent for this territory → coverage
     * unavailable. This is NOT a zero count. */
    const firmsCode = firmsCodeForIso3(iso3);
    if (!firmsCode) {
        return NextResponse.json(
            { status: 'coverage-unavailable', iso3, days },
            { status: 200, headers: { 'Cache-Control': 'no-store' } },
        );
    }

    const acqWindow = { from: utcIsoDaysAgo(days), to: utcIsoDaysAgo(0) };
    const cacheKey = `${source}-${firmsCode}-${days}`;
    const cached = await getCached(cacheKey);

    // Serve a fresh-enough cache outright.
    if (cached && Date.now() - cached.ts < FRESH_MS) {
        const out: FirmsResult = {
            status: 'ok', count: cached.count, days, source, iso3, firmsCode,
            acqWindow: { from: cached.from, to: cached.to },
            fetchedAt: new Date(cached.ts).toISOString(),
            partial: false, ageLabel: ageLabel(cached.ts),
        };
        return NextResponse.json(out, {
            status: 200,
            headers: { 'Cache-Control': 'no-store', 'X-Firms-Age': ageLabel(cached.ts) || 'unknown' },
        });
    }

    // Fetch the official country CSV. The key only ever lives in this URL,
    // built server-side, and is never returned to the client.
    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 12_000);
        const url = `https://firms.modaps.eosdis.nasa.gov/api/country/csv/${key}/${source}/${firmsCode}/${days}`;
        const res = await fetch(url, {
            signal: ctrl.signal,
            headers: { 'User-Agent': 'AllInSpace-EarthObs/1.0' },
        });
        clearTimeout(t);

        if (!res.ok) {
            // Upstream refused (rate-limited / over quota / down). Serve the
            // last cached count if we have one, flagged partial; otherwise
            // honest "unavailable" — never a fabricated 0.
            if (cached) {
                const out: FirmsResult = {
                    status: 'ok', count: cached.count, days, source, iso3, firmsCode,
                    acqWindow: { from: cached.from, to: cached.to },
                    fetchedAt: new Date(cached.ts).toISOString(),
                    partial: true, ageLabel: ageLabel(cached.ts),
                };
                return NextResponse.json(out, { status: 200, headers: { 'Cache-Control': 'no-store' } });
            }
            return NextResponse.json(
                { status: 'unavailable', iso3, days },
                { status: 200, headers: { 'Cache-Control': 'no-store' } },
            );
        }

        const text = await res.text();
        /* FIRMS returns plain text errors (e.g. "Invalid MAP_KEY") with a
         * 200, so guard the shape: a real CSV starts with a header that
         * names the latitude column. Anything else is treated as a failed
         * fetch, never counted. */
        const looksLikeCsv = /(^|,)latitude(,|$)/i.test(text.split('\n')[0] || '');
        if (!looksLikeCsv) {
            if (cached) {
                const out: FirmsResult = {
                    status: 'ok', count: cached.count, days, source, iso3, firmsCode,
                    acqWindow: { from: cached.from, to: cached.to },
                    fetchedAt: new Date(cached.ts).toISOString(),
                    partial: true, ageLabel: ageLabel(cached.ts),
                };
                return NextResponse.json(out, { status: 200, headers: { 'Cache-Control': 'no-store' } });
            }
            return NextResponse.json(
                { status: 'unavailable', iso3, days },
                { status: 200, headers: { 'Cache-Control': 'no-store' } },
            );
        }

        const count = countCsvRows(text);
        const now = Date.now();
        await storeCache(cacheKey, { ts: now, count, from: acqWindow.from, to: acqWindow.to, source });

        const out: FirmsResult = {
            status: 'ok', count, days, source, iso3, firmsCode,
            acqWindow, fetchedAt: new Date(now).toISOString(),
            partial: false, ageLabel: 'Updated just now',
        };
        return NextResponse.json(out, { status: 200, headers: { 'Cache-Control': 'no-store' } });
    } catch {
        // Network failure / timeout. Serve cache if present (partial), else
        // honest unavailable. Never fabricate a count.
        if (cached) {
            const out: FirmsResult = {
                status: 'ok', count: cached.count, days, source, iso3, firmsCode,
                acqWindow: { from: cached.from, to: cached.to },
                fetchedAt: new Date(cached.ts).toISOString(),
                partial: true, ageLabel: ageLabel(cached.ts),
            };
            return NextResponse.json(out, { status: 200, headers: { 'Cache-Control': 'no-store' } });
        }
        return NextResponse.json(
            { status: 'unavailable', iso3, days },
            { status: 200, headers: { 'Cache-Control': 'no-store' } },
        );
    }
}
