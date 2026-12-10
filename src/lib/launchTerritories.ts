/**
 * launchTerritories · attribute a launch to the sovereign state whose
 * dossier should claim it.
 *
 * Launch Library 2 stamps each pad with the country code of the
 * *physical territory* the pad sits in. For overseas and associated
 * territories that code differs from the sovereign state a user opens
 * in the dossier — most importantly Kourou, French Guiana (GUF),
 * which is where every Ariane and Vega launch lifts off but which the
 * dossier user reaches under France (FRA). Without this mapping France
 * shows "No upcoming launches from this country's territory" while its
 * real manifest sits under GUF.
 *
 * The map only covers territories that are *launch-relevant* today or
 * historically — overseas departments and associated territories that
 * host (or have hosted) orbital / sub-orbital pads — so the dossier
 * attributes the launches a user would expect to see under the
 * sovereign flag. It is deliberately small and explicit: a code not in
 * the map is left as-is (the territory is its own sovereign).
 */

/** Overseas / associated territory ISO3 → sovereign-state ISO3. */
export const TERRITORY_TO_SOVEREIGN: Record<string, string> = {
    // France · Guiana Space Centre, Kourou (the European spaceport) and
    // other French overseas departments / collectivities.
    GUF: 'FRA', // French Guiana · Kourou · Ariane / Vega / Soyuz-at-CSG
    REU: 'FRA', // Réunion
    MYT: 'FRA', // Mayotte
    NCL: 'FRA', // New Caledonia
    PYF: 'FRA', // French Polynesia
    SPM: 'FRA', // Saint Pierre and Miquelon
    GLP: 'FRA', // Guadeloupe
    MTQ: 'FRA', // Martinique
    // United States · territories that host or have hosted launch sites
    // (Kwajalein / Reagan Test Site in the Marshall Islands is a US range;
    // PR / GU / VIR are US territories).
    PRI: 'USA', // Puerto Rico
    GUM: 'USA', // Guam
    VIR: 'USA', // US Virgin Islands
    ASM: 'USA', // American Samoa
    MHL: 'USA', // Marshall Islands · Kwajalein / Reagan Test Site (US range)
    // United Kingdom · overseas territories that host launch ranges
    // (Ascension is part of St Helena · UK range heritage).
    SHN: 'GBR', // Saint Helena, Ascension and Tristan da Cunha
    // China · special administrative regions.
    HKG: 'CHN', // Hong Kong
    MAC: 'CHN', // Macau
};

/**
 * Resolve a launch's pad country code to the ISO3 of the dossier that
 * should claim it. Returns the sovereign state for mapped territories,
 * otherwise the code unchanged (upper-cased for safe comparison).
 */
export function sovereignForLaunchCC(locationCC: string | null | undefined): string {
    if (!locationCC) return '';
    const cc = locationCC.toUpperCase();
    return TERRITORY_TO_SOVEREIGN[cc] ?? cc;
}

/**
 * True when a launch (by its pad country code) belongs in the dossier
 * for `iso3` · either it lifts off from the country's own territory or
 * from an associated / overseas territory mapped to it.
 */
export function launchBelongsTo(locationCC: string | null | undefined, iso3: string): boolean {
    return sovereignForLaunchCC(locationCC) === iso3.toUpperCase();
}
