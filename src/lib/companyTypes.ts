/**
 * Company / organisation entity contract.
 *
 * Captures every organisation the platform pivots into · commercial
 * spacecraft manufacturers (Boeing, SpaceX, Airbus), launch service
 * providers (ULA, Rocket Lab, Arianespace) and government space
 * agencies (NASA, ESA, ISRO, JAXA). One record per organisation
 * regardless of which of those three slots it occupies · the `kind`
 * field tells the consumer which slot dominates.
 *
 * Two data tiers feed this record at runtime:
 *
 *   FEATURED   ~15 hand-curated entries with mission narrative,
 *              key products and citations · same Africa-Spacehubs
 *              human-curation pattern we use for satellites. Lives
 *              in src/lib/database/featuredCompanies.ts and carries
 *              acronyms (NASA, ESA, ISRO) that Wikidata sometimes
 *              omits from skos:altLabel.
 *
 *   WIKIDATA   ~722 entries from a single SPARQL query (CC0 source,
 *              same pattern as the satellite enrichment).
 *              Lives in src/lib/database/companies.wikidata.json,
 *              regenerated with `npm run ingest:companies`.
 *
 * `companyFor(id)` in `src/lib/companies.ts` merges featured over
 * Wikidata field by field, so a featured record's mission narrative
 * wins while the Wikidata-supplied employees count or HQ still
 * shows through if featured doesn't curate it.
 */

/** Which of the three slot types dominates the organisation. The
 *  pivot wiring branches on this · agencies tend to also be
 *  "manufacturers" through their internal labs but the agency label
 *  is the right way to read them in the UI. */
export type CompanyKind =
    | 'manufacturer'
    | 'launch_provider'
    | 'agency';

/** Sourced citation for the curated prose. Mirrors SatelliteSource
 *  for consistency across the platform's entity surfaces. */
export interface CompanySource {
    label: string;
    url: string;
    year?: number;
}

/**
 * Canonical company record. Featured entries fill every field they
 * curate; Wikidata fills the rest of the platform-wide coverage
 * (~722 organisations).
 */
export interface CompanyRecord {
    /** Stable slug, kebab-case · primary key. Derived from the
     *  Wikidata label or hand-set for featured entries. */
    id: string;
    /** Canonical display name · "SpaceX" (featured) or "Space
     *  Exploration Technologies Corp" (Wikidata default). */
    name: string;
    /** Alternative names the platform should match for pivot
     *  resolution · acronyms ("NASA", "ESA"), trade names, etc. */
    altNames?: string[];

    /** Slot type · drives the kind chip in the ficha and which
     *  CountryCompact / SatelliteDetail field the pivot lands on. */
    kind: CompanyKind;
    /** All Wikidata classifications · "agency", "manufacturer",
     *  "launch_provider" can all be true (NASA is all three through
     *  its in-house centres). Used for chips. */
    allKinds?: string[];

    /** ISO3 country of the HQ. Resolved via Wikidata P298 join. */
    country?: string;
    /** Wikidata QID for the country · used by the existing country
     *  registry for flag + name lookup without re-querying. */
    countryQid?: string;
    /** Free-form HQ city ("Hawthorne, California"). */
    hq?: string;

    foundedYear?: number;
    defunctYear?: number;
    employees?: number;

    /** One-line description · Wikidata "description" property or
     *  featured curation. Shown above the spec list in the ficha. */
    description?: string;
    /** Curated long-form mission paragraph · featured only. */
    missionNote?: string;

    /** Up to 8 key products · "Falcon 9", "Dragon", etc. */
    products?: string[];

    /** Cross-links to authoritative external pages. */
    wikidataQid?: string;
    wikipediaUrl?: string;
    websiteUrl?: string;

    /** Citations · featured records only. */
    sources?: CompanySource[];

    /** Per-record provenance · Wikidata-ingested records only. CC0
     *  source, the originating QID, the ingest data date, and a
     *  confidence: 'high' when a clean P17 country was present,
     *  'medium' when the country was derived from the HQ location,
     *  'low' when no country could be resolved. */
    provenance?: {
        source: 'Wikidata';
        qid: string;
        dataDate: string;
        confidence: 'high' | 'medium' | 'low';
    };
}
