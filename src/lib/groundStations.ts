/**
 * Ground stations by country · a curated dataset for ALL IN SPACE.
 *
 * The principal ground-station, tracking and teleport sites per country,
 * compiled from the operators' own published material and reputable
 * references. Like the rest of the platform's data, every station carries a
 * verifiable source. It is not exhaustive: it lists the principal stations,
 * not every antenna. Commercial GSaaS networks that do not publish a full
 * per-site list (Atlas, Leaf Space) contribute only their named sites.
 *
 * Keyed by ISO 3166-1 alpha-3.
 *
 * This module used to import the raw SatNOGS and Wikidata exports
 * and merge them at runtime. Seven client components import
 * `groundStationsFor`, and the Atlas ground-station metric calls it once per
 * country just to read a count, so 2.5 MB of JSON sat on the /explore critical
 * path to produce 208 integers and at most eight stations per country on
 * screen. The merge is deterministic, so it happens once at build time now:
 * see groundStationsRaw.ts for the resolver and the raw sources, and
 * scripts/build_ground_station_index.mjs for the generator. 0.26 MB instead of
 * 2.5 MB, generated from the resolver's own output so the result is identical.
 */
import indexRaw from './database/groundStations.index.json';

export interface GroundStation {
    /** Station or site name. */
    name: string;
    /** The operator or network. */
    operator: string;
    /** City, region or site. */
    location: string;
    /** Frequency bands or role, where the source publishes it. */
    bands?: string;
    /** Primary verifiable source. */
    source: { label: string; url: string };
    /** Site coordinates in decimal degrees · site-level where known, else the named town. */
    lat?: number;
    lng?: number;
}

const INDEX = indexRaw as unknown as {
    countries: number;
    stations: number;
    byIso: Record<string, GroundStation[]>;
};

/** Principal ground stations on record for a country · curated first, then
 *  the capped fallback tiers. Empty array when none are catalogued. */
export function groundStationsFor(iso3: string): GroundStation[] {
    if (!iso3) return [];
    return INDEX.byIso[iso3.toUpperCase()] ?? [];
}
