/**
 * /api/celestrak-norad · per-NORAD TLE fallback proxy.
 *
 * CelesTrak's grouped feeds (active, geo, gnss, ...) cover the
 * popular constellations but miss the long tail of specialised
 * payloads (national HEO sats, experimental CubeSats, defunct-but-
 * still-tracked craft). The keyword-based mirror we hit in the
 * primary `/api/celestrak` route inherits that gap.
 *
 * When the front-end has NORAD ids the grouped cache doesn't carry,
 * it calls this endpoint with `?ids=12345,67890,...`. We fan out
 * one request per id to CelesTrak's authoritative gp.php endpoint
 * and return the merged TLE text. Capped at 200 ids per request to
 * avoid abuse · the SatExplorer pre-filters to selected sats so 200
 * is comfortably above any reasonable selection.
 */

import { NextResponse } from 'next/server';
import { rateLimit, clientKey } from '@/lib/rateLimit';

export const maxDuration = 30;

const MAX_IDS = 200;
const PER_FETCH_TIMEOUT_MS = 8000;

async function fetchOne(norad: string): Promise<string | null> {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), PER_FETCH_TIMEOUT_MS);
    try {
        const r = await fetch(
            `https://celestrak.org/NORAD/elements/gp.php?CATNR=${encodeURIComponent(norad)}&FORMAT=TLE`,
            { signal: ctrl.signal, headers: { 'User-Agent': 'ALL-IN-SPACE/1.0' } },
        );
        clearTimeout(t);
        if (!r.ok) return null;
        const text = (await r.text()).trim();
        /* CelesTrak returns "No GP data found" as plain text when the
         * NORAD is unknown · skip those so the merged feed only has
         * real triplets. */
        if (!text || /no gp data/i.test(text)) return null;
        const lines = text.split('\n').map(l => l.replace(/\r$/, '').trim()).filter(Boolean);
        if (lines.length < 3) return null;
        return `${lines[0]}\n${lines[1]}\n${lines[2]}`;
    } catch {
        clearTimeout(t);
        return null;
    }
}

export async function GET(req: Request) {
    const limited = rateLimit(`celestrak-norad:${clientKey(req)}`, 30, 60_000);
    if (!limited.allowed) {
        return NextResponse.json({ error: 'rate limited' }, {
            status: 429,
            headers: { 'Retry-After': String(limited.retryAfterSec) },
        });
    }

    const { searchParams } = new URL(req.url);
    const idsParam = searchParams.get('ids') ?? '';
    const ids = idsParam.split(',').map(s => s.trim()).filter(Boolean).slice(0, MAX_IDS);
    if (ids.length === 0) {
        return new NextResponse('', { headers: { 'Content-Type': 'text/plain' } });
    }

    const triplets = await Promise.all(ids.map(fetchOne));
    const merged = triplets.filter((x): x is string => !!x).join('\n');
    return new NextResponse(merged, {
        headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
        },
    });
}
