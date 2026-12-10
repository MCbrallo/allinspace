/**
 * Spaceport / launch facility entity contract.
 *
 * One record per launch site catalogued by Wikidata (107 total, all
 * with country, 91 with coords, 92 with Wikipedia article). The
 * pivot direction is the SatelliteDetail "From" field · clicking the
 * launch site name in a satellite's spec sheet opens this entity.
 *
 * Single data tier · Wikidata SPARQL only. No featured curation
 * required because the dataset is small and well-covered already.
 * If a specific spaceport ever needs richer prose, add it to a
 * future featuredSpaceports.ts the same way featuredCompanies works.
 */

export interface SpaceportRecord {
    /** Stable slug · primary key (kebab-case from the Wikidata label). */
    id: string;
    wikidataQid?: string;

    /** Display name · "Kennedy Space Center", "Baikonur Cosmodrome". */
    name: string;
    /** SATCAT launch-site codes + acronyms (KSC, CCAFS, AFETR, WAL,
     *  etc.). Used by the pivot index to match the launchSiteCode
     *  string on a SatelliteRecord to the spaceport entity. */
    altNames?: string[];
    /** One-line Wikidata description. */
    description?: string;

    /** ISO3 country of the host territory. Reconciled to the modern ISO-3
     *  the facility physically sits in; where Wikidata carried a
     *  historical state code (e.g. SUN), the original is kept in
     *  `countryWikidata`. */
    country?: string;
    countryQid?: string;
    /** Original (pre-reconciliation) Wikidata country code, present only on
     *  records whose `country` was normalised from a historical state. */
    countryWikidata?: string;
    /** Decimal-degree latitude / longitude · parsed from Wikidata
     *  Point WKT. May be missing for ~16 of the 107 entries. */
    lat?: number;
    lng?: number;
    establishedYear?: number;

    /** All operators on record · Cape Canaveral has USSF + USAF + NASA
     *  tenant operators across history, all returned together. */
    operators?: string[];

    wikipediaUrl?: string;
}
