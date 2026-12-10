import { NextResponse } from 'next/server';
import { rateLimit, clientKey } from '@/lib/rateLimit';

/* ══════════════════════════════════════════════════════════════
   NASA POWER climate normals at a point — server proxy

   Turns the EO "Climate & Weather" layers into a real, quantitative
   readout: the long-term climatology (1991-2020) of 2 m air temperature
   and precipitation at a client-supplied point (the flat-map centre).

   Upstream (free, NO key / auth required):
     https://power.larc.nasa.gov/api/temporal/climatology/point
       ?parameters=T2M,PRECTOTCORR&community=AG&longitude=..&latitude=..&format=JSON
   T2M is in °C; PRECTOTCORR is mm/day. The annual value is keyed 'ANN';
   the missing-data fill is -999.

   Honest-data contract — the route only ever returns:
     · { status:'ok', tempC, precipMmYr, monthlyTemp:[…], lat, lon, source }
     · { status:'unavailable' }   POWER did not respond / errored / bad shape
   Values are passed through from NASA POWER; nothing is interpolated or
   invented. A point with a fill value is reported 'unavailable', not 0.
   ══════════════════════════════════════════════════════════════ */

export const maxDuration = 30;

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;
const FILL = -999;
const FRESH_MS = 24 * 60 * 60 * 1000; // climatology is static; cache a day in memory

interface PowerPayload {
    status: 'ok';
    lat: number;
    lon: number;
    tempC: number;
    precipMmYr: number;
    monthlyTemp: number[];
    source: string;
}

const memCache = new Map<string, { ts: number; payload: PowerPayload }>();

const isReal = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > FILL + 1;

export async function GET(request: Request) {
    const rl = rateLimit(`nasa-power:${clientKey(request)}`, 30, 60_000);
    if (!rl.allowed) {
        return NextResponse.json(
            { error: 'Rate limit exceeded. Please slow down.' },
            { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
        );
    }

    const { searchParams } = new URL(request.url);
    const lat = Number(searchParams.get('lat'));
    const lon = Number(searchParams.get('lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        return NextResponse.json({ error: 'Invalid lat/lon' }, { status: 400 });
    }

    const rLat = Math.round(lat * 2) / 2; // 0.5° grid · POWER resolution, also caches neighbours together
    const rLon = Math.round(lon * 2) / 2;
    const cacheKey = `${rLat}_${rLon}`;
    const cached = memCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < FRESH_MS) {
        return NextResponse.json(cached.payload, { status: 200, headers: { 'Cache-Control': 'no-store' } });
    }

    const unavailable = () =>
        NextResponse.json({ status: 'unavailable' }, { status: 200, headers: { 'Cache-Control': 'no-store' } });

    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 18_000);
        const url = 'https://power.larc.nasa.gov/api/temporal/climatology/point'
            + `?parameters=T2M,PRECTOTCORR&community=AG&longitude=${rLon}&latitude=${rLat}&format=JSON`;
        const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'AllInSpace-EarthObs/1.0' } });
        clearTimeout(t);
        if (!res.ok) return unavailable();

        const json = await res.json();
        const param = json?.properties?.parameter;
        const t2m = param?.T2M;
        const prec = param?.PRECTOTCORR;
        if (!t2m || !prec || !isReal(t2m.ANN) || !isReal(prec.ANN)) return unavailable();

        const monthlyTemp = MONTHS.map(m => (isReal(t2m[m]) ? Math.round(t2m[m] * 10) / 10 : null))
            .filter((x): x is number => x != null);

        const payload: PowerPayload = {
            status: 'ok',
            lat: rLat,
            lon: rLon,
            tempC: Math.round(t2m.ANN * 10) / 10,
            // PRECTOTCORR ANN is a mean mm/day · convert to an annual total.
            precipMmYr: Math.round(prec.ANN * 365.25),
            monthlyTemp,
            source: 'NASA POWER · climatology 1991-2020',
        };
        memCache.set(cacheKey, { ts: Date.now(), payload });
        return NextResponse.json(payload, { status: 200, headers: { 'Cache-Control': 'no-store' } });
    } catch {
        return unavailable();
    }
}
