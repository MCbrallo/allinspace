import { NextResponse } from 'next/server';

/* ──────────────────────────────────────────────────────────────
   /api/worldbank?iso=XXX — live country indicators.
   Pulls the most-recent available value for each indicator straight
   from the World Bank Open Data API, so figures stay current without
   touching the static dossier. Cached in-memory for 24h.
   ────────────────────────────────────────────────────────────── */

interface Indicator { value: number; year: number }
interface WBResult { iso: string; indicators: Record<string, Indicator | null> }

const CACHE = new Map<string, { ts: number; data: WBResult }>();
const TTL_MS = 24 * 60 * 60 * 1000;

const INDICATORS: Record<string, string> = {
    population: 'SP.POP.TOTL',
    internet: 'IT.NET.USER.ZS',
    gdpPerCapita: 'NY.GDP.PCAP.CD',
    urban: 'SP.URB.TOTL.IN.ZS',
    lifeExpectancy: 'SP.DYN.LE00.IN',
};

/** Fetch the most-recent value of one indicator for a country. */
async function fetchIndicator(iso: string, code: string): Promise<Indicator | null> {
    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch(
            `https://api.worldbank.org/v2/country/${iso}/indicator/${code}?format=json&mrv=1`,
            { signal: ctrl.signal, next: { revalidate: 86400 } },
        );
        clearTimeout(t);
        if (!res.ok) return null;
        const json = await res.json();
        const row = Array.isArray(json) && Array.isArray(json[1]) ? json[1][0] : null;
        if (!row || row.value == null) return null;
        return { value: Number(row.value), year: Number(row.date) };
    } catch {
        return null;
    }
}

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const iso = (searchParams.get('iso') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    if (iso.length !== 3) {
        return NextResponse.json({ error: 'Invalid ISO3 code.' }, { status: 400 });
    }

    const cached = CACHE.get(iso);
    if (cached && Date.now() - cached.ts < TTL_MS) {
        return NextResponse.json(cached.data);
    }

    const keys = Object.keys(INDICATORS);
    const values = await Promise.all(keys.map(k => fetchIndicator(iso, INDICATORS[k])));
    const indicators: Record<string, Indicator | null> = {};
    keys.forEach((k, i) => { indicators[k] = values[i]; });

    const data: WBResult = { iso, indicators };
    CACHE.set(iso, { ts: Date.now(), data });
    return NextResponse.json(data, {
        headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=172800' },
    });
}
