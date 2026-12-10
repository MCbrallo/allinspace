/**
 * Spotlight builders for the workspace globe overlay.
 *
 * Lives in its own file so the rest of the workspace can call
 * `buildSatSpotlight` without dragging in `CountryDetail.tsx` (which
 * pulls recharts and the whole dossier tree). Used by SatellitesPanel,
 * the workspace store, and by CountryDetail itself.
 *
 * Two helpers:
 *  · `fetchTleByNorad()` · loads and caches the active TLE catalogue
 *    indexed by NORAD id. The promise is shared across the app so
 *    multiple callers within one session share a single fetch.
 *  · `buildSatSpotlight(norads, label, sourceIso3?)` · turns a list of
 *    NORAD ids into a `Spotlight` (sat markers, orbit polylines, no
 *    stations). Colours come from `SPOTLIGHT_PALETTE` while the count
 *    stays small; above the threshold we fall back to the orbit-class
 *    hue so a big set still reads as classed.
 */

import { twoline2satrec } from 'satellite.js';
import { buildSatData } from '../space3DGlobeData';
import { generatePath, orbitColor, compressAlt } from '@/lib/orbitalUtils';
import type { Spotlight } from './workspaceStore';
import { fetchActiveTleLines } from '@/lib/celestrakCatalogue';

/* Shared module-level cache · the MAP is cached here, but the catalogue text
 * behind it comes from lib/celestrakCatalogue so this parser and the globe's
 * own share ONE download. They used to hold separate caches and issue
 * separate requests for the same 2.4 MB resource. */
const TLE_CACHE: { p: Promise<Map<string, [string, string, string]>> | null } = { p: null };

export function fetchTleByNorad(): Promise<Map<string, [string, string, string]>> {
    if (!TLE_CACHE.p) {
        TLE_CACHE.p = fetchActiveTleLines()
            .then(lines => {
                const byNorad = new Map<string, [string, string, string]>();
                for (let t = 0; t + 2 < lines.length; t += 3) {
                    const l1 = lines[t + 1];
                    if (l1 && l1[0] === '1') {
                        byNorad.set(String(parseInt(l1.substring(2, 7))), [lines[t], l1, lines[t + 2]]);
                    }
                }
                return byNorad;
            })
            .catch(() => new Map());
    }
    return TLE_CACHE.p;
}

/* 12-hue palette · perfect for distinguishing up to 12 satellites at a
 * glance. Beyond that we fall back to the orbit-class colour. */
export const SPOTLIGHT_PALETTE = [
    '#7C5CE6', '#33C0D6', '#E6B450', '#FF6B9D',
    '#1E9E5A', '#C2502E', '#5DAFE8', '#D88A2E',
    '#9D7FFF', '#22C29A', '#FFB300', '#E55C5C',
];
export const PALETTE_THRESHOLD = 12;

/**
 * Build a Spotlight overlay from a list of NORAD ids. Each id gets a
 * marker at the satellite's current sub-point and a full-revolution
 * orbit polyline. The catalogue lookup is shared via `fetchTleByNorad`.
 */
export async function buildSatSpotlight(
    norads: string[], label: string, sourceIso3?: string,
): Promise<Spotlight> {
    const byNorad = await fetchTleByNorad();
    /* Keep the originating NORAD id alongside the TLE triplet so we
     *  can stamp it onto each spotlight marker for downstream links
     *  (the side-panel "open source" button targets CelesTrak/N2YO). */
    type Match = { norad: string; tle: [string, string, string] };
    const matched: Match[] = norads
        .map(n => {
            const tle = byNorad.get(n);
            return tle ? { norad: n, tle } : null;
        })
        .filter((x): x is Match => !!x);

    /* Fallback · the cached grouped feed misses long-tail payloads
     *  (national HEO sats, experimental CubeSats…). For unmatched
     *  NORADs we hit our per-norad proxy which goes straight to
     *  CelesTrak gp.php. Done in a single batched request so the
     *  user-perceived latency stays low even with many missing. */
    const matchedSet = new Set(matched.map(m => m.norad));
    const missing = norads.filter(n => !matchedSet.has(n));
    if (missing.length > 0) {
        try {
            const r = await fetch(`/api/celestrak-norad?ids=${missing.join(',')}`);
            if (r.ok) {
                const text = (await r.text()).trim();
                const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
                for (let i = 0; i + 2 < lines.length; i += 3) {
                    const l1 = lines[i + 1];
                    if (!l1 || l1[0] !== '1') continue;
                    const norad = String(parseInt(l1.substring(2, 7)));
                    matched.push({
                        norad,
                        tle: [lines[i], lines[i + 1], lines[i + 2]],
                    });
                }
            }
        } catch { /* network error · silent · matched stays partial */ }
    }

    /** Colour for satellite at sample index i. Below the threshold each
     *  gets its own palette colour; above it we fall back to orbit-class
     *  so the field still reads as classed. */
    const colorAt = (i: number, orbitType: string): string => {
        if (matched.length <= PALETTE_THRESHOLD) {
            return SPOTLIGHT_PALETTE[i % SPOTLIGHT_PALETTE.length];
        }
        return orbitColor(orbitType);
    };

    const sats: Spotlight['sats'] = [];
    const markStep = matched.length > 1200 ? Math.ceil(matched.length / 1200) : 1;
    for (let i = 0; i < matched.length; i += markStep) {
        const { norad, tle: [nm, l1, l2] } = matched[i];
        const s = buildSatData(nm, l1, l2, '#FFFFFF');
        if (s) {
            const color = colorAt(i, s.orbitType);
            sats.push({
                /* alt is compressed for the globe; altKm is the real
                 * altitude and is what any panel is allowed to print. */
                lat: s.lat, lng: s.lng, alt: compressAlt(s.alt),
                altKm: s.altKm,
                orbitType: s.orbitType, name: s.name, color, norad,
            });
        }
    }

    const orbits: Spotlight['orbits'] = [];
    const orbStep = matched.length > 140 ? Math.ceil(matched.length / 140) : 1;
    for (let i = 0; i < matched.length; i += orbStep) {
        const { tle: [nm, l1, l2] } = matched[i];
        try {
            const s = buildSatData(nm, l1, l2, '#FFFFFF');
            if (!s) continue;
            const rec = twoline2satrec(l1, l2);
            const color = colorAt(i, s.orbitType);
            const stepMs = Math.max(4000, (s.periodMin * 60000) / 230);
            const pts = generatePath(rec, color, 240, stepMs, false)
                .flatMap(sg => sg.path)
                .map(([la, ln, al]) => [la, ln, compressAlt(al)] as [number, number, number]);
            if (pts.length > 2) orbits.push({ color, pts });
        } catch { /* skip satellites that fail to propagate */ }
    }
    return { label, sats, orbits, stations: [], sourceIso3, kind: 'sats' };
}
