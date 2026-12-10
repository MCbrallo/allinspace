/**
 * Satellite entity contract · the canonical shape for any
 * spacecraft surfaced by the platform.
 *
 * Three data tiers feed this record at runtime:
 *
 *   FEATURED   ·  hand-curated entries in `featuredSatellites.ts` for
 *                 the ~30 most-known objects (ISS, JWST, Hubble,
 *                 Sentinel, GPS, Starlink-1, etc.). These carry the
 *                 rich qualitative fields (mission, payload, narrative,
 *                 sourced).
 *
 *   GCAT       ·  machine-ingested join of Jonathan McDowell's General
 *                 Catalog of Artificial Space Objects with our SATCAT
 *                 (process · `scripts/ingest_gcat.js`). Adds operator,
 *                 manufacturer, mass and EOL for the long tail of
 *                 ~18 000 active objects without prose.
 *
 *   SATCAT     ·  the in-memory CelesTrak SATCAT (`satcatHelpers.ts`).
 *                 Always present, always fresh. Carries orbital
 *                 kinematics and launch-site code.
 *
 * `satelliteFor(noradId)` in `src/lib/satellites.ts` merges the three
 * with featured winning over GCAT winning over SATCAT, so the
 * SatelliteDetail surface always renders the richest record available
 * without breaking when GCAT has not been ingested yet.
 */

import type { SatOrbitClass } from './satcatHelpers';

/**
 * High-level purpose of the spacecraft. Used by filters and overlays
 * (e.g. "show all EO satellites") and by the SatelliteDetail header
 * chip. Mirrors UNOOSA / SIA categories collapsed to what we can
 * realistically derive from operator + name.
 */
export type SatellitePurpose =
    | 'comms'         // communications · GEO comsats, LEO constellations, broadcast
    | 'eo'            // Earth observation · imaging, weather, climate, radar
    | 'navigation'    // GNSS · GPS, Galileo, BeiDou, GLONASS, regional augmentation
    | 'science'       // astronomy, planetary, heliophysics, exoplanet
    | 'crewed'        // crewed spacecraft and resupply (Dragon, Soyuz, ISS modules)
    | 'tech-demo'     // technology demonstrators, in-orbit servicing prototypes
    | 'military'      // declared military / SIGINT / SBIRS / reconnaissance
    | 'recon'         // imaging reconnaissance (also under military but split)
    | 'other'         // catch-all for amateur, edu, undeclared
    | 'unknown';

/**
 * Operational status. Aligned with CelesTrak SATCAT codes but expanded
 * with explicit EOL state we curate separately.
 */
export type SatelliteStatus =
    | 'operational'
    | 'non-operational'
    | 'partial'
    | 'backup'
    | 'spare'
    | 'extended'
    | 'decayed'
    | 'unknown';

/**
 * Sourced datum · used inside featured records so every prose field
 * carries a citation. Same shape as DossierSource for consistency
 * across the platform's two main entity surfaces.
 */
export interface SatelliteSource {
    label: string;
    url: string;
    year?: number;
}

/**
 * Canonical satellite record. Featured entries fill every field; GCAT
 * entries fill identity + operator + manufacturer + mass; SATCAT-only
 * entries fill identity + orbit. Consumers should treat every
 * non-required field as potentially absent.
 */
export interface SatelliteRecord {
    /** CelesTrak NORAD catalog number · stable identity, always present. */
    norad: string;
    /** Display name as it appears in SATCAT (typically uppercase). */
    name: string;
    /** International designator (e.g. "2015-007A") · GCAT supplies this. */
    cospar?: string;
    /** Alternative or human-friendly names (e.g. "JWST", "James Webb"). */
    altNames?: string[];

    /** ISO3 country of registration · joined from SATCAT byIso index. */
    ownerIso3?: string;
    /** Who operates the spacecraft today · NOT always the same as the
     *  country (e.g. Starlink owned by US-SpaceX, but a Starlink for
     *  Mexico is still registered under USA). */
    operator?: string;
    /** Primary manufacturer (bus + integration). */
    manufacturer?: string;

    /** Launch date in YYYY-MM-DD form when known. */
    launchDate?: string;
    /** CelesTrak launch-site code · expand via LAUNCH_SITES. */
    launchSiteCode?: string;
    /** Launch vehicle name (e.g. "Falcon 9 Block 5"). */
    launchVehicle?: string;

    status: SatelliteStatus;
    /** End-of-life date when the spacecraft was retired / disposed. */
    endOfLifeDate?: string;

    /** Launch mass in kilograms (GCAT supplies this for ~half). */
    massKg?: number;

    /** Orbit class · always from SATCAT. */
    orbitClass: SatOrbitClass;
    period?: number;
    inclination?: number;
    apogee?: number;
    perigee?: number;

    /** Primary mission category · featured records always set this; GCAT
     *  records carry 'unknown' unless we can infer from operator. */
    purpose: SatellitePurpose;
    /** Free-form one-paragraph mission narrative · featured only. */
    missionNote?: string;
    /** Free-form payload / instrument description · featured only. */
    payloadNote?: string;

    /** Constellation membership when applicable (e.g. "Starlink",
     *  "GPS III", "Sentinel"). Replaces the regex-based `familyOf()`
     *  heuristic with a real field when curated. */
    constellation?: string;

    /** Citations for the curated prose. Featured records only. */
    sources?: SatelliteSource[];

    /** English Wikipedia article URL when present · supplied by the
     *  Wikidata tier (CC0 source, public SPARQL endpoint). Used by
     *  SatelliteDetail to offer a "read the full article" outbound
     *  link for the long tail without us having to curate prose. */
    wikipediaUrl?: string;
}
