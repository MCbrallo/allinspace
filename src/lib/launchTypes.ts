/**
 * Launch entity contract.
 *
 * One record per orbital launch event. Cross-links the Spaceport,
 * LaunchVehicle and Satellite entities · clicking a notable launch
 * chip on any of those fichas opens this one.
 *
 * Two data tiers feed the catalogue at runtime:
 *
 *   FEATURED   ~200 hand-curated launches with editorial description
 *              and per-record sources (Sputnik 1, Vostok 1, Apollo 11,
 *              Hubble, JWST, Falcon Heavy Demo, Artemis I, etc.).
 *              Lives in src/lib/database/featuredLaunches.ts.
 *
 *   CATALOGUE  All orbital launches catalogued in GCAT's launch.tsv
 *              (Jonathan McDowell, JSR · CC BY 4.0). Slim schema, one
 *              row per launch_tag. Lives in
 *              src/lib/database/launches.gcat.json. Regenerated via
 *              `npm run ingest:gcat-launches`.
 *
 * launchFor(id) in src/lib/launches.ts merges featured over catalogue
 * field by field, so a featured launch's narrative wins while the
 * catalogue-supplied site code or payload NORAD list still shows
 * through if the featured record does not curate it.
 */

/** Mission outcome at the moment the launch left the pad. Derived
 *  from GCAT's LaunchCode (OS=success, OF=failure, OE=partial) for
 *  catalogue rows · featured rows set it explicitly. */
export type LaunchStatus = 'success' | 'partial' | 'failure' | 'unknown';

/** What the launch was attempting. GCAT classifies these via the
 *  first character of LaunchCode · O=orbital, S=sounding rocket,
 *  M=missile test, A=anti-satellite, etc. We carry only the four
 *  categories the platform pivots on. */
export type LaunchCategory = 'orbital' | 'suborbital' | 'deep_space' | 'test';

/** Sourced citation for the curated narrative. Mirrors the satellite
 *  and company source shape for consistency across entity surfaces. */
export interface LaunchSource {
    label: string;
    url: string;
    year?: number;
}

export interface LaunchRecord {
    /** Stable slug · primary key. Derived from launch tag plus mission
     *  name (e.g. 'sputnik-1-1957-10-04', 'apollo-11-1969-07-16'). */
    id: string;
    /** Raw GCAT Launch_Tag for cross-reference back to launch.tsv. */
    launchTag: string;

    /** Display name · "Apollo 11", "STS-1", "Falcon Heavy Demo". */
    mission: string;
    /** Alternative mission names · COSPAR designations, programme
     *  names, anything a user might search for. */
    altNames?: string[];

    /** ISO 8601 UTC date · "1969-07-16T13:32:00Z" when GCAT has a
     *  time, "1969-07-16" when only a date is recorded. */
    date: string;

    /** Slug of the LaunchVehicleRecord that flew the mission. Resolved
     *  by name lookup against the launchVehicles catalogue at ingest
     *  time · null when no match is found. */
    vehicleId?: string;
    /** Vehicle name as printed in GCAT (or curated for featured). Used
     *  as the display label and as a fallback when vehicleId is null. */
    vehicleName: string;

    /** GCAT launch-site code (NIIP-5, CC, KSC, WI, etc.). */
    siteCode?: string;
    /** Slug of the SpaceportRecord matched by code or name. Null when
     *  the catalogue has no matching entity. */
    siteId?: string;
    /** Human-readable site label · "Baikonur · LC1", "Kennedy LC-39A". */
    siteName?: string;

    /** Lead agency / operator string from GCAT (MVS, NASA, SPACEX). */
    operator?: string;

    category?: LaunchCategory;
    status: LaunchStatus;

    /** NORAD ids of the payloads this launch deployed · joined back
     *  to the satellite catalogue for the "Launched on" pivot on
     *  SatelliteDetail and the "Payloads" chip cloud on this ficha. */
    payloadNorads?: string[];

    /** Editorial paragraph · featured tier only. The catalogue rows
     *  leave this empty and rely on the metadata above for context. */
    description?: string;

    /** Citations · featured rows always have at least one, catalogue
     *  rows carry a single GCAT entry. */
    sources: LaunchSource[];
}
