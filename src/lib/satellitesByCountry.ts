/**
 * Active-satellites-by-country index.
 *
 * Payload · this used to import the 5.75 MB GCAT payload
 * catalogue (`satellites.gcat.json` via `gcatRecords.ts`) and project
 * every operational/extended payload onto an ISO-3 bucket at module
 * load. Because this module is consumed by CLIENT components
 * (CountryDetail header, IndustryCardGrid) that shipped the whole
 * catalogue to the browser. The projection result is tiny (~93 states),
 * so it is now precomputed at build time into
 * `sat_counts_by_country.json` (~0.8 KB) by
 * `scripts/build_atlas_index.js`, and this module just reads that map.
 *
 * The counts are byte-identical to the previous in-bundle computation:
 * the build script mirrors the same `OWNER_STATE_TO_ISO3` mapping and
 * the same operational/extended filter. Re-run `npm run build:atlas-index`
 * after re-ingesting GCAT so the counts track the catalogue.
 *
 * Consumed by the dossier header strip (Active satellites KPI),
 * Activity/Satellites, and the server-side per-country pages
 * (countryPageData.ts) · all read the same source of truth.
 */

import countsRaw from './database/sat_counts_by_country.json';

/* ISO-3 → operational count. Includes both `operational` and `extended`
 * statuses (post-mission-life but still beaconing); pre-launch and
 * decayed payloads are excluded. Multi-state pseudo codes (ESA, EU,
 * EUMETSAT …) are present for org-level reporting. */
const COUNT_BY_ISO3 = countsRaw as unknown as Record<string, number>;

/**
 * Count of currently-operational payloads attributed to a country's
 * state code by GCAT (operational + extended). Returns 0 for any code
 * not present.
 */
export function activeSatellitesFor(iso3: string): number {
    if (!iso3) return 0;
    return COUNT_BY_ISO3[iso3.toUpperCase()] ?? 0;
}

/** Sum across all indexed states. Useful for the global summary. */
export function totalActiveSatellites(): number {
    let s = 0;
    for (const k in COUNT_BY_ISO3) s += COUNT_BY_ISO3[k];
    return s;
}

/** Full ranking · used by Activity / Satellites and benchmark views.
 *  Returns descending by count. */
export function rankActiveSatellites(): Array<{ iso3: string; count: number }> {
    return Object.entries(COUNT_BY_ISO3)
        .map(([iso3, count]) => ({ iso3, count }))
        .sort((a, b) => b.count - a.count);
}
