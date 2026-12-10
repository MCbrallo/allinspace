/**
 * Treaty / international instrument entity contract  / Tier 3.
 *
 * Captures the eight instruments that make up the international legal
 * regime for outer space:
 *
 *   FIVE UNOOSA TREATIES
 *     Outer Space Treaty (1967)
 *     Rescue Agreement (1968)
 *     Liability Convention (1972)
 *     Registration Convention (1975)
 *     Moon Agreement (1979)
 *
 *   THREE INFORMAL INSTRUMENTS
 *     Artemis Accords (2020)
 *     Missile Technology Control Regime · MTCR (1987)
 *     Hague Code of Conduct · HCoC (2002)
 *
 * The "informal" group does not sit under a UN multilateral treaty
 * frame · MTCR is an export-control regime, HCoC is a voluntary
 * transparency code, Artemis Accords are a US-led bilateral instrument.
 * They are catalogued alongside the UN treaties because every country
 * dossier already tracks membership in all eight.
 *
 * Two data sources feed a Treaty record:
 *
 *   FEATURED   src/lib/database/featuredTreaties.ts · all eight records
 *              curated by hand with full description, article counts,
 *              depositary, full-text URL, sources. Authoritative tier.
 *
 *   WIKIDATA   src/lib/database/treaties.wikidata.json · per-instrument
 *              signatory list pulled via SPARQL from Wikidata P1891
 *              (signatory). Sparse for the five UN treaties (Wikidata
 *              does not carry per-country ratification status for
 *              them); rich for the Artemis Accords. Where Wikidata is
 *              missing, the resolver derives signatories from the
 *              country dossier registry (audited_dump.json) which
 *              already carries un_treaties / artemis_accords / mtcr /
 *              hcoc status per country.
 *
 * The resolver in src/lib/treaties.ts merges both sources and exposes
 * the public API.
 */

/** Per-country signatory status. Mirrors UNTreatyStatus from
 *  dossierTypes.ts so the values flow through without translation when
 *  derived from the country dossier registry. */
export type TreatyStatus = 'ratified' | 'signed_only' | 'no';

/** Whether the instrument is a UN multilateral treaty (under UNOOSA
 *  custody) or an informal regime / accord that sits outside the UN
 *  treaty system. Drives the kind chip in the ficha. */
export type TreatyKind = 'un_treaty' | 'informal_instrument';

/** Cited source for the curated treaty record. Mirrors the
 *  CompanySource / SatelliteSource shape so authorities cascade
 *  consistently across the platform's entity surfaces. */
export interface TreatySource {
    label: string;
    url: string;
    year?: number;
}

/** One signatory state's posture on one instrument. */
export interface TreatySignatory {
    /** ISO 3166-1 alpha-3. */
    iso3: string;
    /** Status. `ratified` is the canonical "in force for this state"
     *  value. `signed_only` indicates the state signed but never
     *  ratified · the instrument is not legally binding on them. `no`
     *  means no signature on record. */
    status: TreatyStatus;
    /** ISO 8601 date the state signed the instrument · optional, only
     *  available for some Wikidata-sourced records. */
    signedDate?: string;
    /** ISO 8601 date the state ratified · optional, mostly unknown
     *  outside the UNOOSA status document. */
    ratifiedDate?: string;
}

/**
 * Canonical treaty record. Each of the eight instruments has exactly
 * one record · the featured tier curates the editorial prose, the
 * dossier / Wikidata layer fills the signatory list.
 */
export interface TreatyRecord {
    /** Stable slug · primary key.
     *  e.g. 'outer-space-treaty', 'artemis-accords'. */
    id: string;
    /** Canonical display name · "Outer Space Treaty" not the longer
     *  "Treaty on Principles Governing the Activities of States in the
     *  Exploration and Use of Outer Space ...". */
    name: string;
    /** Acronym · "OST", "MTCR", "HCoC". Shown in the codes row. */
    shortName?: string;
    /** Alternative names · the formal title used by UN registries,
     *  common abbreviations, language variants. Used by the name
     *  index so a free-form lookup hits the same record. */
    altNames?: string[];

    /** Year the instrument was opened for signature · the canonical
     *  date used to identify the treaty ("the 1967 treaty"). */
    year: number;
    /** Whether the instrument is a UN multilateral treaty or an
     *  informal regime. */
    kind: TreatyKind;

    /** Editorial description · 2-3 paragraphs of context · what the
     *  instrument does, what gap it filled, what it left open. Plain
     *  prose, no markdown. */
    description: string;

    /** Number of articles in the substantive body · canonical figure
     *  cited in legal analysis. */
    articles?: number;
    /** Depositary state or organisation · who holds the original
     *  instrument and receives ratifications. "Secretary-General of
     *  the United Nations" for the five UN treaties. */
    deposited?: string;
    /** Where the instrument was opened for signature. */
    openedAt?: string;

    /** Direct URL to the authoritative full text · UNOOSA or the
     *  instrument's secretariat for the informal regimes. */
    fullTextUrl?: string;
    wikipediaUrl?: string;
    /** Wikidata QID for cross-references. */
    wikidataQid?: string;

    /** Cited sources · used in the ficha's source line. */
    sources: TreatySource[];

    /** Per-country signatory posture. Derived from the country dossier
     *  registry for the five UN treaties + Artemis Accords + MTCR +
     *  HCoC at module load time, and optionally enriched with Wikidata
     *  P1891 / pq:P585 dates. Sorted ratified first, then signed_only,
     *  then alphabetical by iso3 within each group. */
    signatories: TreatySignatory[];
}
