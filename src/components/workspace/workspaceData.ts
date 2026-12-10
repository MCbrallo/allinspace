'use client';

import { useEffect, useState } from 'react';
import { fetchActiveTleLines } from '@/lib/celestrakCatalogue';
import { geoContains } from 'd3-geo';
import { propagate, gstime, eciToGeodetic, radiansToDegrees } from 'satellite.js';
import { buildSatData, type SatData } from '../space3DGlobeData';
import { classifyOrbit, computeAltKm, EARTH_RADIUS_KM, type OrbitType } from '@/lib/orbitalUtils';
import { CAPITALS } from '@/lib/capitals';
import type { CompanyLite } from './workspaceStore';

/**
 * Shared, cached data loaders for the workspace. Each dataset loads once
 * (module-level cache) and is consumed by both the globe and the panels.
 */

// ── Countries (GeoJSON) ──────────────────────────────────────────────────────
let countriesCache: any[] | null = null;

export function useCountries(): any[] {
    const [data, setData] = useState<any[]>(countriesCache || []);
    useEffect(() => {
        if (countriesCache) return;
        let cancelled = false;
        fetch('/data/countries.geojson')
            .then(r => r.json())
            .then(g => {
                countriesCache = (g.features || []).filter((f: any) => iso3of(f.properties));
                if (!cancelled) setData(countriesCache!);
            })
            .catch(() => {});
        return () => { cancelled = true; };
    }, []);
    return data;
}

/** Natural Earth uses -99 for uncertain ISO codes — fall back gracefully. */
export function iso3of(p: Record<string, unknown> | undefined): string {
    if (!p) return '';
    const eh = p.ISO_A3_EH as string;
    if (eh && eh !== '-99') return eh;
    return (p.ADM0_A3 as string) || (p.ISO_A3 as string) || '';
}
export function nameOf(p: Record<string, unknown> | undefined): string {
    return ((p?.ADMIN as string) || (p?.NAME as string) || '').trim();
}
/** Natural Earth marks some countries' ISO_A2 as -99 — fill those in. */
const ISO3_TO_2: Record<string, string> = {
    FRA: 'fr', NOR: 'no', GBR: 'gb', USA: 'us', IND: 'in', KOS: 'xk',
    SOM: 'so', SDS: 'ss', CYN: 'cy', SAH: 'eh', SOL: 'so',
};
/** Two-letter code (lowercase) for flag lookups — '' when uncertain. */
export function iso2of(p: Record<string, unknown> | undefined): string {
    const a2 = p?.ISO_A2 as string;
    if (a2 && a2 !== '-99' && a2.length === 2) return a2.toLowerCase();
    const wb = p?.WB_A2 as string;
    if (wb && wb !== '-99' && wb.length === 2) return wb.toLowerCase();
    return ISO3_TO_2[iso3of(p)] || '';
}

// ── Satellites (live TLE) ────────────────────────────────────────────────────

/** Lightweight catalogue record — parsed cheaply, no SGP4 propagation. */
export interface SatLite {
    id: string;
    name: string;
    noradId: number;
    orbitType: OrbitType;
    altKm: number;
    tle1: string;
    tle2: string;
}

export interface SatCounts { LEO: number; MEO: number; GEO: number; HEO: number }

/**
 * Classify a satellite straight from its TLE — mean motion (line 2, cols
 * 53-63) gives the period, eccentricity (cols 27-33) the shape. This skips
 * the costly SGP4 initialisation, so the whole catalogue classifies in ms.
 */
function liteFromTle(name: string, l1: string, l2: string): SatLite | null {
    if (!name || !l1 || !l2 || l1[0] !== '1' || l2[0] !== '2') return null;
    const noradId = parseInt(l1.substring(2, 7));
    const mm = parseFloat(l2.substring(52, 63));        // revolutions / day
    if (!isFinite(mm) || mm <= 0 || !isFinite(noradId)) return null;
    const ecc = parseFloat(`0.${l2.substring(26, 33).trim()}`);
    const altKm = computeAltKm(1440 / mm);
    return {
        id: String(noradId),
        name: name.trim(),
        noradId,
        orbitType: classifyOrbit(altKm, isFinite(ecc) ? ecc : 0),
        altKm,
        tle1: l1,
        tle2: l2,
    };
}

let catalogueCache: SatLite[] | null = null;
let satSampleCache: SatData[] | null = null;
let countsCache: SatCounts | null = null;
const ZERO_COUNTS: SatCounts = { LEO: 0, MEO: 0, GEO: 0, HEO: 0 };

/** TLE lines for a NORAD id from the cheap-parsed catalogue · used by
 *  SatelliteDetail to recover an epoch when the selection carries no
 *  TLE (pivots from chips set tle1/tle2 to ''). Null until loaded. */
export function catalogueTleFor(noradId: number): { tle1: string; tle2: string } | null {
    if (!catalogueCache) return null;
    const hit = catalogueCache.find(s => s.noradId === noradId);
    return hit ? { tle1: hit.tle1, tle2: hit.tle2 } : null;
}

/** Tracker search matcher · case-insensitive substring on the
 *  name OR exact/prefix match on the NORAD digits. An all-digit query
 *  still matches names that carry those digits (STARLINK-3041,
 *  COSMOS 2551). Returns the full match set · callers cap what they
 *  render. Empty query → empty result, never the whole catalogue. */
export function searchCatalogue(catalogue: SatLite[], query: string): SatLite[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const isDigits = /^\d+$/.test(q);
    return catalogue.filter(s =>
        s.name.toLowerCase().includes(q)
        || (isDigits && String(s.noradId).startsWith(q)),
    );
}

/* ── Low-cadence re-propagation ─────────────────────
 *
 * The globe sample used to be propagated ONCE at load and frozen; only
 * the selected satellite was re-propagated. A module-level 45 s tick
 * re-propagates the cached sample in place (new objects, new array, so
 * React sees the change) and pushes ONE state bump per subscribed
 * consumer. Ticks are skipped while the document is hidden, and the
 * interval stops when the last subscriber unmounts. */

const REPROPAGATE_MS = 45_000;
const satSubscribers = new Set<(sats: SatData[]) => void>();
let repropagateTimer: ReturnType<typeof setInterval> | null = null;

function repropagateSample(): void {
    if (!satSampleCache || satSampleCache.length === 0) return;
    const now = new Date();
    const gmst = gstime(now);
    satSampleCache = satSampleCache.map(s => {
        try {
            const pv = propagate(s.satrec, now);
            if (!pv || !pv.position || typeof pv.position === 'boolean') return s;
            const gd = eciToGeodetic(pv.position, gmst);
            const v = pv.velocity;
            return {
                ...s,
                lat: radiansToDegrees(gd.latitude),
                lng: radiansToDegrees(gd.longitude),
                alt: gd.height / EARTH_RADIUS_KM,
                velocity: v && typeof v !== 'boolean'
                    ? Math.sqrt(v.x ** 2 + v.y ** 2 + v.z ** 2)
                    : s.velocity,
            };
        } catch {
            return s; // keep the last good position for this object
        }
    });
    const next = satSampleCache;
    satSubscribers.forEach(fn => fn(next));
}

function startRepropagation(): void {
    if (repropagateTimer) return;
    repropagateTimer = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        if (satSubscribers.size === 0) return;
        repropagateSample();
    }, REPROPAGATE_MS);
}

function stopRepropagationIfIdle(): void {
    if (satSubscribers.size === 0 && repropagateTimer) {
        clearInterval(repropagateTimer);
        repropagateTimer = null;
    }
}

/**
 * Loads the orbital catalogue. The full list is parsed cheaply (`catalogue`
 * + `counts` appear almost instantly); a representative sample is then
 * propagated for the globe (`sats`) on a deferred tick so the panel paints
 * its numbers first. Individual objects are propagated on demand elsewhere.
 */
export function useSatellites(active: boolean): {
    catalogue: SatLite[]; sats: SatData[]; counts: SatCounts; loading: boolean;
    /** The catalogue request came back with nothing. Distinct from
     *  `loading`: an empty catalogue is otherwise indistinguishable from
     *  one that has not arrived, and the Tracker rendered that as
     *  "Loading the orbital catalogue" with no way out. */
    failed: boolean;
    /** Try again · clears the failure and re-runs the fetch. */
    retry: () => void;
} {
    const [catalogue, setCatalogue] = useState<SatLite[]>(catalogueCache || []);
    const [sats, setSats] = useState<SatData[]>(satSampleCache || []);
    const [counts, setCounts] = useState<SatCounts>(countsCache || ZERO_COUNTS);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    /* Subscribe to the 45 s re-propagation tick · one state bump per
     * tick per consumer, paused while the tab is hidden. */
    useEffect(() => {
        if (!active) return;
        const onTick = (next: SatData[]) => setSats(next);
        satSubscribers.add(onTick);
        startRepropagation();
        return () => {
            satSubscribers.delete(onTick);
            stopRepropagationIfIdle();
        };
    }, [active]);

    useEffect(() => {
        // Guard on a NON-EMPTY cache: an empty array is still
        // truthy, so a failed first load that produced `[]` would freeze
        // the Tracker on "Loading" forever. Treat empty as "not loaded".
        if (!active || (catalogueCache && catalogueCache.length > 0)) return;
        let cancelled = false;
        setLoading(true);
        setFailed(false);
        /* Shared with satSpotlight through lib/celestrakCatalogue. The two
         * held separate module caches and each ran its own fetch, so opening
         * the Tracker pulled the same 2.4 MB catalogue twice. */
        fetchActiveTleLines()
            .then(lines => {
                if (cancelled) return;
                const triples = Math.floor(lines.length / 3);

                // 1. Cheap pass — classify the WHOLE catalogue (instant numbers).
                const cat: SatLite[] = [];
                const c: SatCounts = { LEO: 0, MEO: 0, GEO: 0, HEO: 0 };
                for (let t = 0; t < triples; t++) {
                    const i = t * 3;
                    const lite = liteFromTle(lines[i], lines[i + 1], lines[i + 2]);
                    if (lite) { cat.push(lite); c[lite.orbitType]++; }
                }
                // Only cache a real result · an empty parse (network error /
                // empty body) is left uncached so the next mount retries.
                if (cat.length > 0) {
                    catalogueCache = cat;
                    countsCache = c;
                }
                setCatalogue(cat);
                setCounts(c);
                if (cat.length === 0) { setLoading(false); setFailed(true); return; }

                // 2. Deferred pass — propagate the WHOLE catalogue for the
                //    globe so EVERY satellite is visible (owner round-3,
                //    MUY IMPORTANTE). react-globe.gl groups these into a
                //    handful of particle sets per orbit class, so ~15.8k
                //    static points render smoothly; only the selected sat
                //    is re-propagated on the 2 s tick. A high CAP stays as
                //    a safety valve against a pathologically large feed.
                setTimeout(() => {
                    if (cancelled) return;
                    const CAP = 40000;
                    const step = cat.length > CAP ? Math.ceil(cat.length / CAP) : 1;
                    const out: SatData[] = [];
                    for (let k = 0; k < cat.length; k += step) {
                        const s = buildSatData(cat[k].name, cat[k].tle1, cat[k].tle2, '#37486A');
                        if (s) out.push(s);
                    }
                    satSampleCache = out;
                    if (!cancelled) { setSats(out); setLoading(false); }
                }, 0);
            })
            .catch(() => { if (!cancelled) { setLoading(false); setFailed(true); } });
        return () => { cancelled = true; };
    }, [active, attempt]);

    return {
        catalogue, sats, counts, loading, failed,
        retry: () => { setFailed(false); setAttempt(n => n + 1); },
    };
}

/* ── Satellites · by-owner ISO counts ────────────────────────────────
 *
 * Reads `/api/satcat` (CelesTrak SATCAT grouped by owner ISO) and
 * returns a `{ count, max }` snapshot used by the Satellite density
 * overlay's polygonCapColor. Cached at the module level so toggling
 * the overlay does not re-fetch. */
interface SatByIsoResult {
    /** ISO3 → count of payloads in orbit. Empty until data arrives. */
    byIso: Map<string, number>;
    /** Largest count in `byIso` · used to scale the choropleth ramp. */
    max: number;
    /** Pre-fetched flag · false while the first fetch is in flight. */
    ready: boolean;
}

let satByIsoCache: SatByIsoResult | null = null;

export function useSatByIso(active: boolean): SatByIsoResult {
    const empty: SatByIsoResult = { byIso: new Map(), max: 0, ready: false };
    const [data, setData] = useState<SatByIsoResult>(satByIsoCache || empty);
    useEffect(() => {
        // Retry while the cache is unpopulated: a null payload
        // or an empty census must not freeze the overlay — only a real
        // result (≥1 country) is cached.
        if (!active || (satByIsoCache && satByIsoCache.byIso.size > 0)) return;
        let cancelled = false;
        /* Counts only. This overlay reads one integer per country to scale a
         * choropleth ramp and was downloading the entire 2.8 MB census, every
         * satellite record of every country, to get 208 numbers. */
        import('@/lib/satcatHelpers').then(({ fetchSatcatCounts }) => {
            fetchSatcatCounts().then(payload => {
                if (cancelled || !payload) return;
                const map = new Map<string, number>();
                let max = 0;
                for (const [iso, group] of Object.entries(payload.byIso)) {
                    map.set(iso, group.count);
                    if (group.count > max) max = group.count;
                }
                if (map.size === 0) return; // empty census · leave uncached, retry next mount
                satByIsoCache = { byIso: map, max, ready: true };
                setData(satByIsoCache);
            });
        });
        return () => { cancelled = true; };
    }, [active]);
    return data;
}

// ── Companies aggregated by country ──────────────────────────────────────────
export interface CompanyNode {
    iso3: string;
    iso2: string;
    name: string;
    lat: number;
    lng: number;
    count: number;
    companies: CompanyLite[];
}

interface RawCompany {
    name: string; sectorId: string; coordinates: [number, number];
    locationName: string; websiteUrl: string; description: string;
    foundedYear: number; employeeRange?: string;
}

let companyCache: CompanyNode[] | null = null;

export function useCompanyNodes(active: boolean, countries: any[]): { nodes: CompanyNode[]; loading: boolean } {
    const [nodes, setNodes] = useState<CompanyNode[]>(companyCache || []);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!active || companyCache || countries.length === 0) return;
        let cancelled = false;
        setLoading(true);
        import('@/lib/ecosystemData')
            .then(m => {
                if (cancelled) return;
                const comps = (m.COMPANIES || []) as RawCompany[];
                const findCountry = (lat: number, lng: number) => {
                    for (const f of countries) {
                        const bb = f.bbox as number[] | undefined;
                        if (bb && (lng < bb[0] || lng > bb[2] || lat < bb[1] || lat > bb[3])) continue;
                        if (geoContains(f as any, [lng, lat])) return f;
                    }
                    return null;
                };
                interface Group {
                    name: string; props: Record<string, unknown>;
                    latSum: number; lngSum: number; companies: CompanyLite[];
                }
                const groups = new Map<string, Group>();
                for (const c of comps) {
                    const feat = findCountry(c.coordinates[0], c.coordinates[1]);
                    if (!feat) continue;
                    const iso = iso3of(feat.properties);
                    if (!groups.has(iso)) {
                        groups.set(iso, {
                            name: nameOf(feat.properties), props: feat.properties,
                            latSum: 0, lngSum: 0, companies: [],
                        });
                    }
                    const g = groups.get(iso)!;
                    g.latSum += c.coordinates[0];
                    g.lngSum += c.coordinates[1];
                    g.companies.push({
                        name: c.name, sectorId: c.sectorId, websiteUrl: c.websiteUrl,
                        description: c.description, locationName: c.locationName,
                        foundedYear: c.foundedYear, employeeRange: c.employeeRange,
                    });
                }
                const out: CompanyNode[] = [];
                for (const [iso, g] of groups) {
                    const n = g.companies.length;
                    // Anchor the node on the country's capital city; fall back to
                    // the mean of company coordinates only if no capital is known.
                    const cap = CAPITALS[iso];
                    const lat = cap ? cap[0] : g.latSum / n;
                    const lng = cap ? cap[1] : g.lngSum / n;
                    if (!isFinite(lat) || !isFinite(lng)) continue;
                    out.push({
                        iso3: iso, iso2: iso2of(g.props), name: g.name,
                        lat, lng, count: n, companies: g.companies,
                    });
                }
                out.sort((a, b) => b.count - a.count);
                companyCache = out;
                setNodes(out);
            })
            .catch(() => {})
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [active, countries]);

    return { nodes, loading };
}

/* ── Company lookup, lazily ───────────────────────────────────────────
   `@/lib/companies` imports `companies.wikidata.json` (553 KB) plus the
   featured list at module init, and two entity fichas were importing it
   at the top of the file for one call each: the agency pivot on a country
   and the manufacturer pivot on a satellite. Both are optional links ·
   nothing on the page depends on the answer until the reader clicks. So
   half a megabyte shipped with the workspace so that two hyperlinks could
   exist.

   Same idiom as `useCompanyNodes` above: a module-level cache, a
   `cancelled` flag, and the import fired from an effect. The first
   dossier that opens pays for it once; every one after is free. */
type NamedCompany = { id: string; name: string };
let companyFinder: ((needle: string) => NamedCompany | null) | null = null;

export function useCompanyByName(needle: string | null | undefined): NamedCompany | null {
    /* Only exists to re-render once the chunk has landed · the answer
     * itself is derived below, from the module-level cache, so it is
     * correct on the first render of every dossier after the first. */
    const [, setLoaded] = useState(!!companyFinder);

    useEffect(() => {
        if (companyFinder) return;
        let cancelled = false;
        import('@/lib/companies')
            .then(m => {
                companyFinder = (n: string) => {
                    const r = m.findCompanyByName(n);
                    return r ? { id: r.id, name: r.name } : null;
                };
                if (!cancelled) setLoaded(true);
            })
            /* A failed chunk load means the pivot link does not appear.
             * Nothing else on the page depends on the answer. */
            .catch(() => { /* no pivot · the rest of the ficha is unaffected */ });
        return () => { cancelled = true; };
    }, []);

    return needle && companyFinder ? companyFinder(needle) : null;
}
