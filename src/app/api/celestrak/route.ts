import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { rateLimit, clientKey } from '@/lib/rateLimit';
import { FRESHNESS } from '@/lib/freshness';

/* ══════════════════════════════════════════════════════════════
   CelesTrak Proxy API — full catalogue with a durable cache

   CelesTrak serves the complete catalogue but rate-limits hard:
   it returns 403 ("data has not updated since your last download")
   if you re-request a group before its GP set refreshes. So we
   download once, persist it (memory + disk), and keep serving that
   copy. TLEs stay valid for weeks, so a cached set is perfectly
   accurate — positions are re-propagated client-side. The keyword
   TLE API is only a thin fallback when no cache exists at all.
   ══════════════════════════════════════════════════════════════ */

// Building the full catalogue can take ~20s on a cold cache — give the
// route room. (Honored on platforms that support it; harmless elsewhere.)
export const maxDuration = 60;

interface CacheEntry { ts: number; text: string; total: number }

const CACHE_DIR = path.join(process.cwd(), '.cache', 'tle');
const memCache = new Map<string, CacheEntry>();
const FRESH_MS = 6 * 60 * 60 * 1000; // serve without re-fetching for 6h

/* ── Circuit breaker ──
   When CelesTrak is unreachable (timeout / connection refused) every
   request otherwise burns the full timeout before falling back. Once a
   network failure is seen we mark CelesTrak "down" and skip it for a
   cooldown window, so requests go straight to the working fallback. A
   403 (rate-limited) does NOT trip it — that means CelesTrak is up. */
let celestrakDownUntil = 0;
const CELESTRAK_COOLDOWN_MS = 20 * 60 * 1000;

function tripleCount(text: string): number {
    return Math.floor(text.split('\n').filter(l => l.trim()).length / 3);
}

/* ── TLE epoch age ──
   The disk cache re-stamps `ts` on every write, so "cache-fresh" said
   nothing about how old the orbital elements actually are. The honest
   freshness signal is the epoch carried in TLE line 1 (cols 19-32:
   2-digit year + fractional day of year). We compute the MEDIAN epoch
   age across the served set and base the fresh/stale label on that. */

/** Epoch ms from a TLE line 1 · null when unparsable. */
function tleEpochMs(l1: string): number | null {
    if (!l1 || l1[0] !== '1' || l1.length < 32) return null;
    const yy = parseInt(l1.substring(18, 20), 10);
    const day = parseFloat(l1.substring(20, 32));
    if (!Number.isFinite(yy) || !Number.isFinite(day) || day <= 0) return null;
    const year = yy < 57 ? 2000 + yy : 1900 + yy;
    return Date.UTC(year, 0, 1) + (day - 1) * 86400e3;
}

/** Median epoch age in days across every line 1 in a TLE block ·
 *  null when the block carries no parsable epochs. */
function medianEpochAgeDays(text: string): number | null {
    const lines = text.split('\n');
    const ages: number[] = [];
    const now = Date.now();
    for (const raw of lines) {
        const l = raw.replace(/\r$/, '');
        if (l[0] !== '1' || l[1] !== ' ') continue;
        const ep = tleEpochMs(l);
        if (ep !== null) ages.push((now - ep) / 86400e3);
    }
    if (ages.length === 0) return null;
    ages.sort((a, b) => a - b);
    const mid = Math.floor(ages.length / 2);
    const med = ages.length % 2 ? ages[mid] : (ages[mid - 1] + ages[mid]) / 2;
    return Math.round(med * 10) / 10;
}

/** Fresh/stale label driven by EPOCH age, not cache write time. An
 *  unknown epoch age counts as stale. */
function epochLabel(origin: string, ageDays: number | null): string {
    const stale = ageDays === null || ageDays * 86400e3 > FRESHNESS.tle;
    if (origin === 'cache') return stale ? 'cache-stale' : 'cache-fresh';
    return stale ? `${origin}-stale` : origin;
}

/** Union two TLE blocks, deduplicated by NORAD ID (from line 1, cols 3–7).
 *  When the same NORAD appears more than once, keep the triple with the
 *  NEWER epoch — a re-fetch carries fresher elements, and
 *  discarding them (the old "first occurrence wins") would freeze stale
 *  orbits in the cache forever. Insertion order is preserved so the set
 *  still only ever grows. */
function mergeTriples(...blocks: string[]): string {
    const order: string[] = [];
    const byId = new Map<string, { triple: string; epoch: number }>();
    for (const block of blocks) {
        if (!block) continue;
        const lines = block.split('\n').map(l => l.replace(/\r$/, '').trim()).filter(Boolean);
        for (let i = 0; i + 2 < lines.length; i += 3) {
            const [name, l1, l2] = [lines[i], lines[i + 1], lines[i + 2]];
            if (!name || !l1 || !l2) break;
            const id = l1.substring(2, 7).trim();
            if (!id) continue;
            const epoch = tleEpochMs(l1) ?? -Infinity;
            const prev = byId.get(id);
            if (!prev) {
                order.push(id);
                byId.set(id, { triple: `${name}\n${l1}\n${l2}`, epoch });
            } else if (epoch > prev.epoch) {
                // Same satellite, fresher elements — replace in place.
                byId.set(id, { triple: `${name}\n${l1}\n${l2}`, epoch });
            }
        }
    }
    return order.map(id => byId.get(id)!.triple).join('\n');
}

async function readDiskCache(group: string): Promise<CacheEntry | null> {
    try {
        const raw = await fs.readFile(path.join(CACHE_DIR, `${group}.json`), 'utf8');
        const e = JSON.parse(raw) as CacheEntry;
        return e?.text ? e : null;
    } catch { return null; }
}

async function storeCache(group: string, entry: CacheEntry): Promise<void> {
    memCache.set(group, entry);
    try {
        await fs.mkdir(CACHE_DIR, { recursive: true });
        await fs.writeFile(path.join(CACHE_DIR, `${group}.json`), JSON.stringify(entry));
    } catch { /* disk optional — memory cache still holds it */ }
}

async function getCached(group: string): Promise<CacheEntry | null> {
    return memCache.get(group) || (await readDiskCache(group));
}

/* ── Group-to-search mapping for the TLE fallback API ──
   Uses text-match, so we pick keywords that return relevant results.
   Multi-term groups search each term in parallel for wider coverage. ── */
const GROUP_SEARCH_MAP: Record<string, string[]> = {
    stations:          ['TIANHE', 'ZARYA'],
    gnss:              ['NAVSTAR', 'GALILEO', 'BEIDOU', 'GLONASS', 'QZSS', 'IRNSS'],
    weather:           ['NOAA', 'GOES', 'METEOSAT', 'METEOR-M', 'FENGYUN', 'HIMAWARI', 'METOP', 'SENTINEL', 'SUOMI'],
    starlink:          ['STARLINK'],
    oneweb:            ['ONEWEB'],
    geo:               ['INTELSAT', 'SES', 'EUTELSAT', 'TDRS', 'ASTRA', 'VIASAT', 'ECHOSTAR'],
    active:            ['STARLINK', 'ONEWEB', 'IRIDIUM', 'COSMOS', 'NAVSTAR',
                        'GALILEO', 'BEIDOU', 'GLONASS', 'GLOBALSTAR', 'FLOCK',
                        'LEMUR', 'SKYSAT', 'YAOGAN', 'INTELSAT', 'SES',
                        'GOES', 'NOAA', 'METEOR', 'ICEYE', 'GONETS',
                        'PLEIADES', 'SENTINEL', 'TIANHE', 'PROGRESS', 'ORBCOMM'],
    'gps-ops':         ['NAVSTAR'],
    galileo:           ['GALILEO', 'GSAT'],
    beidou:            ['BEIDOU'],
    glonass:           ['GLONASS'],
    iridium:           ['IRIDIUM'],
    'iridium-NEXT':    ['IRIDIUM'],
    globalstar:        ['GLOBALSTAR'],
    orbcomm:           ['ORBCOMM'],
    science:           ['HUBBLE', 'CHANDRA', 'SWIFT', 'FERMI', 'JASON'],
    noaa:              ['NOAA'],
    goes:              ['GOES'],
    'cosmos-1408-debris': ['COSMOS 1408'],
    cubesat:           ['CUBESAT', 'FLOCK', 'LEMUR'],
    planet:            ['FLOCK', 'SKYSAT'],
    spire:             ['LEMUR'],
    ses:               ['SES', 'ASTRA'],
    intelsat:          ['INTELSAT'],
};

/* ── Pages per group for the TLE fallback (20 results/page) ── */
const GROUP_PAGE_COUNTS: Record<string, number> = {
    starlink: 40,
    active: 50,           // 25 terms × 2 pages × 100 results
    oneweb: 30,
    gnss: 24,           // 4 pages × 6 terms = 24 pages
    geo: 21,            // 3 pages × 7 terms
    weather: 27,        // 3 pages × 9 terms
    'cosmos-1408-debris': 25,
    iridium: 10,
    'iridium-NEXT': 10,
    globalstar: 5,
    orbcomm: 5,
    cubesat: 15,
    planet: 10,
    spire: 5,
    stations: 3,
};
const DEFAULT_PAGE_COUNT = 5;

/* ── Groups where text-search totalItems is wildly inaccurate ── */
const USE_LOADED_COUNT_GROUPS = new Set([
    'stations',
    'science',
]);

/* ── Valid CelesTrak groups ── */
const VALID_GROUPS = new Set([
    'stations', 'gnss', 'weather', 'starlink', 'oneweb', 'geo', 'active',
    'gps-ops', 'galileo', 'beidou', 'glonass', 'iridium', 'iridium-NEXT',
    'globalstar', 'orbcomm', 'science', 'geodetic', 'engineering',
    'education', 'radar', 'cubesat', 'noaa', 'goes', 'resource',
    'tdrss', 'argos', 'planet', 'spire', 'visual', 'tle-new',
    'ses', 'intelsat', 'swarm', 'cosmos-1408-debris', 'fengyun-1c-debris',
    'iridium-33-debris', '2019-006', 'analyst',
]);

/* ── Four at a time, and never past the deadline ──
 *
 * Every fallback below used to fire its whole page list at once ·
 * `Promise.all` over 40 or 50 fetches. The fallback API refuses that. It
 * was measured against the live endpoint, same 25 terms and
 * 50 requests each time, varying only the concurrency:
 *
 *     4 parallel  · 50/50 ok  · 1,720 objects · 10.0s
 *     6 parallel  · 75/75 ok  · 2,267 objects · 19.2s
 *     8 parallel  ·  3/100 ok ·   300 objects ·  3.0s · 97 × HTTP 508
 *
 * So the burst did not fetch the catalogue faster, it threw most of it
 * away. Every group was serving whatever survived the refusals · the
 * Starlink group asked for 40 pages and returned about 23 pages' worth ·
 * and `active`, whose only path is the sweep, returned nothing at all and
 * the route answered 502. The Tracker read that as "still loading" and
 * spun forever.
 *
 * A pool, and a wall clock. The deadline matters as much as the limit:
 * this runs inside a serverless invocation, so the goal is to return the
 * best catalogue gathered by a given moment, never to run the platform's
 * timer out and return nothing.
 *
 * The two endpoints do not tolerate the same limit. The keyword search
 * takes four happily. The unfiltered listing refuses four · 159 of 160
 * pages came back 508 · and answers one at a time, so the sweep runs
 * serially and simply covers less ground per invocation.
 */
const POOL_SEARCH = 4;
const POOL_LIST = 1;

async function pooled<T, R>(
    items: T[],
    fn: (item: T) => Promise<R>,
    deadline: number,
    limit: number,
): Promise<R[]> {
    const out: R[] = [];
    let next = 0;
    const worker = async () => {
        while (next < items.length && Date.now() < deadline) {
            out.push(await fn(items[next++]));
        }
    };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
    return out;
}

/* ── Helper: Fetch TLE data from the fallback API ── */
async function fetchFromTLEApi(group: string, deadline: number): Promise<{ text: string; total: number } | null> {
    const searchTerms = GROUP_SEARCH_MAP[group] || [group.toUpperCase()];
    const pageCount = GROUP_PAGE_COUNTS[group] || DEFAULT_PAGE_COUNT;
    const pagesPerTerm = Math.max(1, Math.ceil(pageCount / searchTerms.length));

    const jobs: Array<{ term: string; page: number }> = [];
    for (const term of searchTerms) {
        for (let page = 1; page <= pagesPerTerm; page++) jobs.push({ term, page });
    }

    const responses = await pooled(jobs, async ({ term, page }) => {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 12000);
        try {
            const r = await fetch(
                `https://tle.ivanstanojevic.me/api/tle/?search=${encodeURIComponent(term)}&page=${page}&page-size=100`,
                { signal: ctrl.signal },
            );
            clearTimeout(t);
            return r.ok ? await r.json() : null;
        } catch {
            clearTimeout(t);
            return null;
        }
    }, deadline, POOL_SEARCH);
    const allMembers: any[] = [];
    let grandTotal = 0;

    if (searchTerms.length > 1) {
        const seenTotals = new Set<number>();
        for (const data of responses) {
            if (data?.member) allMembers.push(...data.member);
            if (data?.totalItems && !seenTotals.has(data.totalItems)) {
                grandTotal += data.totalItems;
                seenTotals.add(data.totalItems);
            }
        }
    } else {
        for (const data of responses) {
            if (data?.member) allMembers.push(...data.member);
            if (data?.totalItems) grandTotal = data.totalItems;
        }
    }

    if (allMembers.length === 0) return null;

    // Deduplicate by NORAD ID
    const seen = new Set<string>();
    const unique = allMembers.filter(m => {
        const id = m.line1?.substring(2, 7)?.trim();
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
    });

    const text = unique.map((m: any) => `${m.name}\n${m.line1}\n${m.line2}`).join('\n');
    const total = USE_LOADED_COUNT_GROUPS.has(group) ? unique.length : (grandTotal || unique.length);

    return { text, total };
}

/* ── The CelesTrak groups whose union approximates "all active". The
   `active` group itself rate-limits aggressively (403 "not updated"),
   but its constituent groups each have their own bucket — so when the
   monolithic request is refused we rebuild it by merging these. ── */
const ACTIVE_UNION = [
    'starlink', 'oneweb', 'gnss', 'geo', 'weather', 'science', 'stations',
    'intelsat', 'ses', 'iridium-NEXT', 'globalstar', 'orbcomm', 'planet',
    'spire', 'cubesat', 'engineering', 'noaa', 'goes', 'resource', 'geodetic',
];

/* ── Helper: one page of the generic TLE catalogue (100 objects) ── */
async function fetchTlePage(page: number): Promise<string[]> {
    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 8000);
        const r = await fetch(
            `https://tle.ivanstanojevic.me/api/tle/?page-size=100&page=${page}`,
            { signal: ctrl.signal, next: { revalidate: 21600 } },
        );
        clearTimeout(t);
        if (!r.ok) return [];
        const d = await r.json();
        if (!Array.isArray(d?.member)) return [];
        return d.member
            .filter((m: any) => m?.name && m?.line1 && m?.line2)
            .map((m: any) => `${m.name}\n${m.line1}\n${m.line2}`);
    } catch {
        return [];
    }
}

/* ── Helper: pull the whole orbital catalogue, page by page ──
   The generic TLE list covers every tracked object (~25.7k by its own
   count). It is swept one page at a time · see POOL_LIST · so a single
   invocation covers whatever the deadline allows and the union grows
   from there. ── */
async function fetchTleCatalogue(maxPages: number, deadline: number): Promise<string> {
    const pages: number[] = [];
    for (let p = 1; p <= maxPages; p++) pages.push(p);
    const batches = await pooled(pages, fetchTlePage, deadline, POOL_LIST);
    const triples: string[] = [];
    for (const b of batches) triples.push(...b);
    return mergeTriples(triples.join('\n'));
}

/* ── Helper: fetch a single CelesTrak group ── */
async function fetchCelestrakGroup(group: string): Promise<{ text: string; total: number } | null> {
    // Skip entirely while the circuit breaker is open.
    if (Date.now() < celestrakDownUntil) return null;
    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch(
            `https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=tle`,
            {
                signal: ctrl.signal,
                next: { revalidate: 3600 },
                headers: { 'User-Agent': 'AllInSpace-OrbitalCommand/2.0' },
            },
        );
        clearTimeout(t);
        if (!res.ok) return null; // 403 = rate-limited, 4xx/5xx = unavailable

        const text = await res.text();
        const lines = text.split('\n').filter(l => l.trim().length > 0);
        // Reject anything that isn't a proper TLE set (e.g. an error notice).
        if (lines.length < 3 || !/^2 /.test(lines[2])) return null;
        celestrakDownUntil = 0; // reachable — clear any breaker
        return { text, total: Math.floor(lines.length / 3) };
    } catch {
        // Network failure / timeout — open the breaker so we stop hammering.
        celestrakDownUntil = Date.now() + CELESTRAK_COOLDOWN_MS;
        return null;
    }
}

/* ── Helper: Fetch TLE data from CelesTrak ──
   For `active`, try the monolithic group first; if refused, merge the
   constituent groups (deduplicated by NORAD ID). ── */
async function fetchFromCelesTrak(group: string): Promise<{ text: string; total: number } | null> {
    if (group !== 'active') return fetchCelestrakGroup(group);

    const direct = await fetchCelestrakGroup('active');
    if (direct) return direct;

    // Rebuild the active catalogue from its constituent groups.
    const parts = await Promise.all(ACTIVE_UNION.map(g => fetchCelestrakGroup(g)));
    const seen = new Set<string>();
    const triples: string[] = [];
    for (const part of parts) {
        if (!part) continue;
        const lines = part.text.split('\n').map(l => l.replace(/\r$/, ''));
        for (let i = 0; i + 2 < lines.length; i += 3) {
            if (!lines[i] || !lines[i + 1] || !lines[i + 2]) continue;
            const id = lines[i + 1].substring(2, 7).trim();
            if (!id || seen.has(id)) continue;
            seen.add(id);
            triples.push(`${lines[i]}\n${lines[i + 1]}\n${lines[i + 2]}`);
        }
    }
    if (triples.length === 0) return null;
    return { text: triples.join('\n'), total: triples.length };
}

/* ══════════════════════════════════════════════════════════════
   MAIN HANDLER — Race both sources simultaneously
   ══════════════════════════════════════════════════════════════ */
export async function GET(request: Request) {
    const rl = rateLimit(`celestrak:${clientKey(request)}`, 60, 60_000);
    if (!rl.allowed) {
        return NextResponse.json(
            { error: 'Rate limit exceeded. Please slow down.' },
            { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
        );
    }

    /* Everything upstream shares one wall clock. `maxDuration` is 60s, so
     * this leaves room to merge, persist and serve whatever was gathered
     * rather than being cut off mid-sweep and returning nothing. */
    const deadline = Date.now() + 40_000;

    const { searchParams } = new URL(request.url);
    const group = searchParams.get('group') || 'stations';

    if (!VALID_GROUPS.has(group)) {
        return NextResponse.json({ error: 'Invalid group' }, { status: 400 });
    }

    // A catalogue this size counts as "complete" — below it, keep trying
    // to grow on every request (CelesTrak rate-limits each group, so the
    // full set accumulates over several calls as windows reopen).
    const COMPLETE = group === 'active' ? 9000 : 1;

    /* The payload is plain text TLE triples, so the freshness meta
     * travels in headers: X-Tle-Epoch-Age-Days carries the median
     * line-1 epoch age and X-Data-Source bases fresh/stale on it. */
    const serve = (text: string, total: number, origin: string) => {
        const ageDays = medianEpochAgeDays(text);
        /* A thin draw must not be frozen for an hour.
         *
         * The upstream fallback throttles by IP, so two identical cold
         * requests minutes apart can return 1,839 objects and 395 · both
         * honest, one far more useful. Since the CDN caches whatever comes
         * back, a partial catalogue used to become the answer for everyone
         * for the next hour. It is now held for five minutes, so the next
         * request tries again and the good draw is the one that sticks. */
        const partial = tripleCount(text) < COMPLETE;
        return new NextResponse(text, {
            headers: {
                'Content-Type': 'text/plain; charset=utf-8',
                'Cache-Control': partial
                    ? 'public, s-maxage=300, stale-while-revalidate=3600'
                    : 'public, s-maxage=3600, stale-while-revalidate=86400',
                'X-Total-Satellites': String(total),
                'X-Data-Source': epochLabel(origin, ageDays),
                'X-Tle-Epoch-Age-Days': ageDays === null ? 'unknown' : String(ageDays),
            },
        });
    };

    const cached = await getCached(group);
    const cachedCount = cached ? tripleCount(cached.text) : 0;
    const cacheAge = cached ? Date.now() - cached.ts : Infinity;
    /* Freshness is the AGE OF THE ORBITAL ELEMENTS, not the cache write
     * time. `storeCache` re-stamps `ts` on every merge, so
     * `cacheAge` only says how recently we touched the file — a >7d
     * catalogue would still pass a write-time check and never refresh.
     * The median line-1 epoch age is the honest signal: once it crosses
     * the TLE threshold the cache is stale and eligible for a re-fetch. */
    const cachedEpochAge = cached ? medianEpochAgeDays(cached.text) : null;
    const epochFresh = cachedEpochAge !== null && cachedEpochAge * 86400e3 <= FRESHNESS.tle;

    // Fast path — serve outright only when the cache is complete AND its
    // elements are genuinely fresh by epoch age. The 6h write-time bound
    // still throttles re-fetches, but epoch-stale data always falls
    // through to the refresh path below.
    if (cached && cachedCount >= COMPLETE && epochFresh && cacheAge < FRESH_MS) {
        return serve(cached.text, cached.total, 'cache');
    }
    // An incomplete cache keeps growing, but not on every hit — only retry
    // upstream every 15 min so requests in between stay fast. Epoch-stale
    // sets are exempt: they must reach upstream to refresh their elements.
    if (cached && epochFresh && cacheAge < 15 * 60 * 1000) {
        return serve(cached.text, cached.total, 'cache-partial');
    }

    // Otherwise pull from CelesTrak and MERGE with whatever we already
    // have — the catalogue only ever grows toward the full set.
    let best = cached?.text || '';
    const celestrak = await fetchFromCelesTrak(group).catch(() => null);
    if (celestrak) best = mergeTriples(best, celestrak.text);

    /* Still short of complete · top up from the fallback API.
     *
     * `active` used to skip the keyword search entirely and go straight to
     * the generic sweep. That was the whole outage: with CelesTrak
     * unreachable, the keyword search was the only source that answered,
     * and the one group the Tracker and the globe actually ask for was the
     * one group that never tried it.
     *
     * Both now run, cheapest first, each stopping at the deadline. The
     * keyword pass is targeted and takes about ten seconds; the generic
     * sweep is broad and fills the rest of the budget. Their union is
     * deduplicated by NORAD with the newer epoch winning. */
    if (tripleCount(best) < COMPLETE) {
        const tle = await fetchFromTLEApi(group, deadline).catch(() => null);
        if (tle) best = mergeTriples(best, tle.text);

        /* The unfiltered sweep is a LAST RESORT, not a top-up.
         *
         * It was measured doing both. Sweeping 160 pages after a keyword
         * pass took thirty extra seconds and added 119 objects to 1,720 ·
         * the listing hands back the same well-known satellites the
         * keyword terms already matched, and it only tolerates one
         * connection, so those thirty seconds are thirty more requests
         * from an address the upstream throttles by IP. The bill for that
         * landed on the OTHER groups: with the sweep running, a fresh
         * `weather` request came back with 47 objects where it normally
         * carries a few hundred.
         *
         * So it runs only when the keyword pass produced nothing at all,
         * which is the case it was there for. A normal cold request now
         * answers in about ten seconds instead of forty. */
        if (group === 'active' && tripleCount(best) === 0 && Date.now() < deadline) {
            const cat = await fetchTleCatalogue(25, deadline).catch(() => '');
            if (cat) best = mergeTriples(best, cat);
        }
    }

    const bestCount = tripleCount(best);
    if (bestCount > 0) {
        // Only persist if we did at least as well as the cache.
        if (bestCount >= cachedCount) {
            await storeCache(group, { ts: Date.now(), text: best, total: bestCount });
        }
        return serve(best, bestCount, celestrak ? 'celestrak' : (cachedCount ? 'cache' : 'tle-fallback'));
    }

    if (cached) return serve(cached.text, cached.total, 'cache');
    return NextResponse.json(
        { error: 'All satellite data sources are currently unavailable. Please try again later.' },
        { status: 502 }
    );
}
