/**
 * Raw ground-station sources and the resolver that merges them.
 *
 * BUILD ONLY · never import this from anything that reaches a browser.
 *
 * It pulls in the 3,916-station SatNOGS export (1.24 MB) and the Wikidata set
 * (1.24 MB). this lived in groundStations.ts, which seven
 * client components import, so all of it shipped on the /explore critical path
 * inside a single 1.7 MB chunk. The resolver dedupes by name and caps the
 * fallback tiers at eight per country, so of those thousands of records only
 * 970 across 126 countries can ever reach a screen.
 *
 * scripts/build_ground_station_index.mjs runs this once at build time and
 * writes the answer to database/groundStations.index.json, which is what the
 * app reads. The index is this resolver's own output rather than a second
 * implementation of it, so the two cannot drift.
 */
import type { GroundStation } from './groundStations';
import { GROUND_STATIONS } from './groundStationsCurated';

/* ── Fallback sources · ingested 2026-05-26 ──────────────
 *
 * SatNOGS Network (open amateur and academic stations · CC BY-SA /
 * AGPL-3.0) and Wikidata (CC0) carry several thousand additional
 * stations. They are NOT a substitute for the curated GROUND_STATIONS
 * map above · the curated set is the authoritative list of principal
 * sites per country, with vetted operator names and source citations.
 *
 * The fallback is appended only when a country has no curated entries,
 * which lets us cover the long tail of nations that host amateur or
 * institutional ground stations but had no curated record. Within
 * each country the merged list is capped to keep the UI usable.
 */
import satnogsRaw from './database/groundStations.satnogs.json';
import wikidataRaw from './database/groundStations.wikidata.json';
import curatedRaw from './database/groundStations.curated.json';

interface SatnogsRecord {
    id: string;
    satnogsId: number;
    name: string;
    operator: string;
    country: string;
    lat: number;
    lng: number;
    altitude?: number;
    bands?: string;
    status?: string;
    observations?: number;
    created?: string;
    source: { label: string; url: string };
}

interface WikidataRecord {
    id: string;
    wikidataQid: string;
    name: string;
    description?: string;
    country?: string;
    lat?: number;
    lng?: number;
    operators?: string[];
    classes?: string[];
    wikipediaUrl?: string;
    establishedYear?: number;
    source: { label: string; url: string };
}

const SATNOGS = satnogsRaw as unknown as {
    meta: Record<string, unknown>;
    stations: SatnogsRecord[];
};
const WIKIDATA = wikidataRaw as unknown as {
    meta: Record<string, unknown>;
    stations: Record<string, WikidataRecord>;
};
/* S3-merged curated stations · produced by
 * `scripts/merge_staging_groundstations.js` from the A1/A2/B1/B2
 * staging output. Schema already matches `GroundStation` so no
 * projection is needed at load time. */
const CURATED_AGENCY_ROSTER = curatedRaw as unknown as {
    meta: Record<string, unknown>;
    stations: Record<string, GroundStation[]>;
};

/** Per-country cap for fallback entries, to keep tooltips and lists
 *  readable. Countries with hundreds of amateur SatNOGS stations would
 *  otherwise dominate the panel. The cap leaves room for the most
 *  observed stations · we sort by observation count, descending. */
const FALLBACK_CAP_PER_COUNTRY = 8;

let FALLBACK_BY_COUNTRY: Map<string, GroundStation[]> | null = null;

function buildFallbackIndex(): Map<string, GroundStation[]> {
    const byIso = new Map<string, GroundStation[]>();

    // Wikidata first · these are institutional sites with clearer names.
    for (const rec of Object.values(WIKIDATA.stations)) {
        if (!rec.country || rec.lat == null || rec.lng == null) continue;
        const iso = rec.country.toUpperCase();
        const list = byIso.get(iso) ?? [];
        list.push({
            name: rec.name,
            operator: rec.operators?.[0] || 'Operator not published',
            location: rec.description || rec.name,
            bands: rec.classes?.join(' · '),
            source: rec.source,
            lat: rec.lat,
            lng: rec.lng,
        });
        byIso.set(iso, list);
    }

    // SatNOGS second · sort by observations so the busiest amateur
    // sites surface first within each country.
    const satByCountry = new Map<string, SatnogsRecord[]>();
    for (const rec of SATNOGS.stations) {
        if (!rec.country) continue;
        const iso = rec.country.toUpperCase();
        const list = satByCountry.get(iso) ?? [];
        list.push(rec);
        satByCountry.set(iso, list);
    }
    for (const [iso, recs] of satByCountry) {
        recs.sort((a, b) => (b.observations ?? 0) - (a.observations ?? 0));
        const list = byIso.get(iso) ?? [];
        for (const rec of recs) {
            list.push({
                name: rec.name,
                operator: rec.operator,
                location: `Lat ${rec.lat.toFixed(2)}, lng ${rec.lng.toFixed(2)}`,
                bands: rec.bands,
                source: rec.source,
                lat: rec.lat,
                lng: rec.lng,
            });
        }
        byIso.set(iso, list);
    }

    return byIso;
}

function normaliseName(s: string): string {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** The ground stations recorded for a country.
 *
 *  Source priority (the four tiers are merged with dedup by
 *  normalised name + iso3):
 *    1. `GROUND_STATIONS` · the hand-curated inline roster at the
 *       top of this file (highest provenance).
 *    2. `CURATED_AGENCY_ROSTER` · S3-merged output from the
 *       agency + commercial-operator scraping fleet (A1/A2/B1/B2).
 *       Adds ~277 stations across 66 countries.
 *    3. Wikidata fallback · institutional sites with Q-IDs.
 *    4. SatNOGS fallback · community-operated amateur receivers.
 *
 *  Tiers 3 and 4 are capped per country so the panel stays usable
 *  in the long tail of nations with hundreds of amateur stations.
 *  Tiers 1 and 2 are never capped or overridden.
 */
export function resolveGroundStationsFromRaw(iso3: string): GroundStation[] {
    const iso = iso3 ? iso3.toUpperCase() : '';
    if (!iso) return [];

    const seen = new Set<string>();
    const out: GroundStation[] = [];
    const push = (s: GroundStation) => {
        const k = normaliseName(s.name);
        if (seen.has(k)) return;
        seen.add(k);
        out.push(s);
    };

    // Tier 1 · curated inline roster (highest provenance · never
    // dropped or capped).
    const inlineCurated = GROUND_STATIONS[iso];
    if (inlineCurated) for (const s of inlineCurated) push(s);

    // Tier 2 · S3-merged agency + commercial-operator roster
    // (also high provenance · never capped).
    const agencyRoster = CURATED_AGENCY_ROSTER.stations?.[iso];
    if (agencyRoster) for (const s of agencyRoster) push(s);

    // Short-circuit · once we have any curated record the fallback
    // tiers are only used to complete the picture, capped tightly so
    // they never dominate. If we have NO curated records yet, the
    // fallback fills the slate up to the cap.
    if (!FALLBACK_BY_COUNTRY) FALLBACK_BY_COUNTRY = buildFallbackIndex();
    const fallback = FALLBACK_BY_COUNTRY.get(iso) ?? [];
    const startedFromCurated = out.length > 0;
    const cap = startedFromCurated
        ? Math.max(0, FALLBACK_CAP_PER_COUNTRY - out.length)
        : FALLBACK_CAP_PER_COUNTRY;
    let added = 0;
    for (const s of fallback) {
        if (added >= cap) break;
        const k = normaliseName(s.name);
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(s);
        added++;
    }
    return out;
}
