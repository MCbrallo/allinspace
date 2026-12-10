import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { rateLimit, clientKey } from '@/lib/rateLimit';
import { ageLabel } from '@/lib/freshness';

/* ══════════════════════════════════════════════════════════════
   NASA FIRMS active-fire DETECTIONS over an area — server proxy

   Turns the fire layer from a single count into a real dataset: the
   per-detection rows (lat/lon, FRP, confidence, acquisition date/time)
   within a client-supplied bounding box, plus a daily aggregation for a
   time series. The client owns the AOI (selected-country bbox or map
   viewport), so no server-side country-geometry table is needed.

   Upstream (free MAP_KEY, server-only — never serialised to the client):
     https://firms.modaps.eosdis.nasa.gov/api/area/csv/<KEY>/<SRC>/<W,S,E,N>/<dayRange>/<date?>
   bbox order = west,south,east,north. dayRange is capped at 5 by FIRMS.

   Honest-data contract — the route only ever returns:
     · { status:'ok', detections:[…], daily:[…], count, frpSum, … }
     · { status:'not-configured' }   no MAP_KEY provisioned
     · { status:'unavailable' }      FIRMS did not respond / errored / bad shape
   A real empty area is { status:'ok', count:0 } — distinct from unavailable.
   Detection coordinates and values are passed through verbatim from FIRMS;
   nothing is interpolated or invented.
   ══════════════════════════════════════════════════════════════ */

export const maxDuration = 30;

const VALID_SOURCES = new Set(['VIIRS_NOAA20_NRT', 'VIIRS_SNPP_NRT', 'MODIS_NRT']);
const DEFAULT_SOURCE = 'VIIRS_NOAA20_NRT';
const MAX_DETECTIONS = 4000; // payload guard; `count` always reports the true total
const FRESH_MS = 15 * 60 * 1000;

const CACHE_DIR = path.join(process.cwd(), '.cache', 'firms-area');
const memCache = new Map<string, { ts: number; payload: AreaPayload }>();

interface Detection {
    lat: number;
    lon: number;
    frp: number;            // fire radiative power, MW
    confidence: string;     // VIIRS: l|n|h · MODIS: 0-100
    acqDate: string;        // YYYY-MM-DD
    acqTime: string;        // HHMM (UTC)
    daynight: string;       // D|N
    brightness: number;     // bright_ti4 (VIIRS) / brightness (MODIS), K
}

interface DailyBucket { date: string; count: number; frpSum: number }

interface AreaPayload {
    status: 'ok';
    source: string;
    bbox: [number, number, number, number];
    days: number;
    count: number;          // true total detections in the window (may exceed returned)
    returned: number;       // detections actually included (<= MAX_DETECTIONS)
    frpSum: number;         // summed FRP over all detections
    capped: boolean;
    detections: Detection[];
    daily: DailyBucket[];
    acqWindow: { from: string; to: string };
    fetchedAt: string;
    partial: boolean;
    ageLabel?: string | null;
}

const utcIsoDaysAgo = (n: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().slice(0, 10);
};

async function readDisk(key: string) {
    try {
        const raw = await fs.readFile(path.join(CACHE_DIR, `${key}.json`), 'utf8');
        return JSON.parse(raw) as { ts: number; payload: AreaPayload };
    } catch { return null; }
}
async function store(key: string, entry: { ts: number; payload: AreaPayload }) {
    memCache.set(key, entry);
    try {
        await fs.mkdir(CACHE_DIR, { recursive: true });
        await fs.writeFile(path.join(CACHE_DIR, `${key}.json`), JSON.stringify(entry));
    } catch { /* memory cache still holds it */ }
}

/** Parse the FIRMS area CSV into typed detections by column name (order-safe). */
function parseDetections(text: string): Detection[] {
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length <= 1) return [];
    const header = lines[0].split(',').map(h => h.trim().toLowerCase());
    const idx = (name: string) => header.indexOf(name);
    const iLat = idx('latitude'), iLon = idx('longitude');
    const iFrp = idx('frp'), iConf = idx('confidence');
    const iDate = idx('acq_date'), iTime = idx('acq_time'), iDn = idx('daynight');
    const iBri = idx('bright_ti4') >= 0 ? idx('bright_ti4') : idx('brightness');
    if (iLat < 0 || iLon < 0) return [];

    const out: Detection[] = [];
    for (let i = 1; i < lines.length; i++) {
        const c = lines[i].split(',');
        const lat = Number(c[iLat]), lon = Number(c[iLon]);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
        out.push({
            lat, lon,
            frp: iFrp >= 0 ? Number(c[iFrp]) || 0 : 0,
            confidence: iConf >= 0 ? (c[iConf] || '').trim() : '',
            acqDate: iDate >= 0 ? (c[iDate] || '').trim() : '',
            acqTime: iTime >= 0 ? (c[iTime] || '').trim() : '',
            daynight: iDn >= 0 ? (c[iDn] || '').trim() : '',
            brightness: iBri >= 0 ? Number(c[iBri]) || 0 : 0,
        });
    }
    return out;
}

function aggregateDaily(dets: Detection[]): DailyBucket[] {
    const m = new Map<string, DailyBucket>();
    for (const d of dets) {
        if (!d.acqDate) continue;
        const b = m.get(d.acqDate) ?? { date: d.acqDate, count: 0, frpSum: 0 };
        b.count += 1;
        b.frpSum += d.frp;
        m.set(d.acqDate, b);
    }
    return [...m.values()].sort((a, b) => a.date.localeCompare(b.date))
        .map(b => ({ ...b, frpSum: Math.round(b.frpSum) }));
}

export async function GET(request: Request) {
    const rl = rateLimit(`firms-area:${clientKey(request)}`, 30, 60_000);
    if (!rl.allowed) {
        return NextResponse.json(
            { error: 'Rate limit exceeded. Please slow down.' },
            { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
        );
    }

    const { searchParams } = new URL(request.url);
    const bboxRaw = (searchParams.get('bbox') || '').split(',').map(Number);
    const srcParam = searchParams.get('src') || DEFAULT_SOURCE;
    const source = VALID_SOURCES.has(srcParam) ? srcParam : DEFAULT_SOURCE;
    const daysRaw = parseInt(searchParams.get('days') || '3', 10);
    const days = Number.isFinite(daysRaw) ? Math.min(5, Math.max(1, daysRaw)) : 3;

    if (bboxRaw.length !== 4 || bboxRaw.some(n => !Number.isFinite(n))) {
        return NextResponse.json({ error: 'Invalid bbox (need west,south,east,north)' }, { status: 400 });
    }
    let [w, s, e, n] = bboxRaw as [number, number, number, number];
    // Clamp to valid ranges and guard ordering.
    w = Math.max(-180, Math.min(180, w)); e = Math.max(-180, Math.min(180, e));
    s = Math.max(-90, Math.min(90, s)); n = Math.max(-90, Math.min(90, n));
    if (e <= w || n <= s) {
        return NextResponse.json({ error: 'Degenerate bbox' }, { status: 400 });
    }
    const bbox: [number, number, number, number] = [w, s, e, n];

    const key = process.env.FIRMS_MAP_KEY;
    if (!key) {
        return NextResponse.json({ status: 'not-configured' }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
    }

    const round = (x: number) => Math.round(x * 100) / 100;
    const cacheKey = `${source}-${days}-${[w, s, e, n].map(round).join('_')}`;
    const cached = memCache.get(cacheKey) || await readDisk(cacheKey);
    if (cached && Date.now() - cached.ts < FRESH_MS) {
        return NextResponse.json(
            { ...cached.payload, partial: false, ageLabel: ageLabel(cached.ts) },
            { status: 200, headers: { 'Cache-Control': 'no-store' } },
        );
    }

    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 18_000);
        const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/${source}/${w},${s},${e},${n}/${days}`;
        const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'AllInSpace-EarthObs/1.0' } });
        clearTimeout(t);

        const serveCacheOrUnavailable = () => {
            if (cached) {
                return NextResponse.json(
                    { ...cached.payload, partial: true, ageLabel: ageLabel(cached.ts) },
                    { status: 200, headers: { 'Cache-Control': 'no-store' } },
                );
            }
            return NextResponse.json({ status: 'unavailable' }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
        };

        if (!res.ok) return serveCacheOrUnavailable();
        const text = await res.text();
        // FIRMS returns plain-text errors with HTTP 200; a real CSV has a latitude column.
        if (!/(^|,)latitude(,|$)/i.test(text.split('\n')[0] || '')) return serveCacheOrUnavailable();

        const all = parseDetections(text);
        const frpSum = Math.round(all.reduce((acc, d) => acc + d.frp, 0));
        const daily = aggregateDaily(all);
        // Cap the returned points (largest FRP first so the strongest fires survive the cap).
        const sorted = [...all].sort((a, b) => b.frp - a.frp);
        const detections = sorted.slice(0, MAX_DETECTIONS);

        const now = Date.now();
        const payload: AreaPayload = {
            status: 'ok', source, bbox, days,
            count: all.length, returned: detections.length, frpSum,
            capped: all.length > MAX_DETECTIONS,
            detections, daily,
            acqWindow: { from: utcIsoDaysAgo(days), to: utcIsoDaysAgo(0) },
            fetchedAt: new Date(now).toISOString(),
            partial: false, ageLabel: 'Updated just now',
        };
        await store(cacheKey, { ts: now, payload });
        return NextResponse.json(payload, { status: 200, headers: { 'Cache-Control': 'no-store' } });
    } catch {
        if (cached) {
            return NextResponse.json(
                { ...cached.payload, partial: true, ageLabel: ageLabel(cached.ts) },
                { status: 200, headers: { 'Cache-Control': 'no-store' } },
            );
        }
        return NextResponse.json({ status: 'unavailable' }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
    }
}
