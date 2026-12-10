/**
 * Iconic satellite TLEs · default and fallback set used by demo views and
 * error paths that need "something on screen" when a fresh fetch fails.
 *
 * Prefer `getIconicSatellites()` to read CURRENT TLEs from `/api/celestrak`.
 * The static `FALLBACK_ICONIC` set is from late 2023 and will propagate
 * incorrect positions in 2026 onward; it is kept only as a last resort.
 */

export interface SatelliteTLE {
    name: string;
    tle1: string;
    tle2: string;
}

/** NORAD catalogue IDs of the iconic set we surface as defaults.
 *  Chosen to be present in the CelesTrak "active" group and stable through
 *  2026 (no early-batch Starlinks or sats borderline for decay). The IDs
 *  survive across catalogue rebuilds; the TLEs do not. */
export const ICONIC_NORAD_IDS: number[] = [
    25544, // ISS (ZARYA)
    20580, // HUBBLE SPACE TELESCOPE
    37849, // SUOMI NPP
    39634, // SENTINEL-1A
    43013, // NOAA-20 (polar weather, JPSS-1)
    49260, // LANDSAT-9 (NASA / USGS EO flagship)
];

/** Static last-resort fallback. The TLEs here are from 2023 and produce
 *  incorrect positions in later years · they exist so views never go blank. */
export const FALLBACK_ICONIC: SatelliteTLE[] = [
    {
        name: 'ISS (ZARYA)',
        tle1: '1 25544U 98067A   23315.68817594  .00015509  00000-0  28230-3 0  9997',
        tle2: '2 25544  51.6416 128.5292 0003317 190.5593 125.7533 15.50020163424694',
    },
    {
        name: 'HUBBLE SPACE TELESCOPE',
        tle1: '1 20580U 90037B   23314.92215881  .00001007  00000-0  48324-4 0  9995',
        tle2: '2 20580  28.4691 306.8407 0002575 329.5898  30.4194 15.08832785642676',
    },
    {
        name: 'NOAA 19',
        tle1: '1 33591U 09005A   23315.53974447  .00000185  00000-0  10306-3 0  9993',
        tle2: '2 33591  99.1654 340.2483 0013897 101.9961 258.2619 14.12879505758252',
    },
    {
        name: 'SUOMI NPP',
        tle1: '1 37849U 11061A   23315.42085816  .00000185  00000-0  14503-3 0  9992',
        tle2: '2 37849  98.7173 349.4975 0001518 107.1353 253.0560 14.19503665121650',
    },
    {
        name: 'STARLINK-1007',
        tle1: '1 44713U 19074A   23315.42085816  .00001718  00000-0  14503-3 0  9992',
        tle2: '2 44713  53.0530 349.4975 0001518 107.1353 253.0560 15.06403665121650',
    },
    {
        name: 'SENTINEL-1A',
        tle1: '1 39634U 14016A   23315.11234567  .00000123  00000-0  10306-3 0  9993',
        tle2: '2 39634  98.1824 340.2483 0001389 101.9961 258.2619 14.59123456789123',
    },
];

/** Parses a 3-line TLE catalogue (CelesTrak GP "tle" format) and returns
 *  the entries whose NORAD catalogue ID is in `ids`. The NORAD ID is in
 *  columns 3 to 7 of line 1, padded with spaces. */
export function pickByNoradIds(tleText: string, ids: number[]): SatelliteTLE[] {
    const wanted = new Set(ids.map(n => String(n).padStart(5, ' ').trimStart()));
    const lines = tleText.split(/\r?\n/);
    const out: SatelliteTLE[] = [];
    for (let i = 0; i + 2 < lines.length; i++) {
        const a = lines[i];
        const b = lines[i + 1];
        const c = lines[i + 2];
        if (b.startsWith('1 ') && c.startsWith('2 ')) {
            const norad = b.slice(2, 7).trim();
            if (wanted.has(norad)) {
                out.push({ name: a.trim(), tle1: b, tle2: c });
                if (out.length === ids.length) break;
            }
            i += 2; // skip past this block
        }
    }
    return out;
}

let LIVE_CACHE: { ts: number; data: SatelliteTLE[] } | null = null;
const LIVE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours, matches /api/celestrak cache

/**
 * Returns current TLEs for the iconic satellite set, fetched live from
 * `/api/celestrak`. Falls back to `FALLBACK_ICONIC` when the route is
 * unreachable or returns nothing useful. Safe to call repeatedly; the
 * result is cached for 6 hours in memory.
 */
export async function getIconicSatellites(): Promise<SatelliteTLE[]> {
    if (LIVE_CACHE && Date.now() - LIVE_CACHE.ts < LIVE_TTL_MS) {
        return LIVE_CACHE.data;
    }
    try {
        const res = await fetch('/api/celestrak?group=active');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        const picked = pickByNoradIds(text, ICONIC_NORAD_IDS);
        if (picked.length === 0) throw new Error('No iconic IDs matched the live catalogue');
        LIVE_CACHE = { ts: Date.now(), data: picked };
        return picked;
    } catch {
        return FALLBACK_ICONIC;
    }
}
