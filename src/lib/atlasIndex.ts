/**
 * Client-safe projection of the audited country dossier (G4 payload diet).
 *
 * `audited_dump.json` (~4.2 MB) is SERVER-ONLY · it ships only through
 * the `/api/country/[iso3]` route and RSC. The browser never imports it.
 *
 * The three client surfaces that previously pulled the full dump only
 * needed a small fixed subset per country:
 *   · metrics.ts      · Atlas choropleth classify()/display()
 *   · regionalStats.ts· region / world KPI averages
 *   · treaties.ts     · per-country treaty signatory lists
 *
 * That subset is precomputed into `atlas_index.json` (~140 KB) by
 * `scripts/build_atlas_index.js` (`npm run build:atlas-index`). This
 * module is the single typed entry point for it · the only place the
 * compact index is imported into the bundle graph.
 */

import atlasRaw from './database/atlas_index.json';
import type { TreatyStatus } from './treatyTypes';

/** Treaty / legal-framework subset · mirrors the fields treaties.ts reads. */
export interface AtlasLegalFramework {
    un_treaties?: Record<string, TreatyStatus>;
    artemis_accords?: { member: boolean; signed_date?: string; order?: number };
    mtcr?: { member: boolean; joined_year?: number };
    hcoc?: { member: boolean; subscribed_date?: string };
}

/** Precomputed KPI figures · identical extraction to regionalStats.kpisOf. */
export interface AtlasKpi {
    medianAge: number | null;
    under25: number | null;
    literacy: number | null;
    internet: number | null;
    genderGap: number | null;
}

export interface AtlasEntry {
    // Atlas choropleth inputs
    popTotal: number | null;
    popMedianAge: number | null;
    urbanizationPct: number | null;
    agencyName: string | null;
    /** How the space function is held · national_agency | institute | proxy |
     *  host | in_formation | other | none. Read by the agency metric so it
     *  cannot infer existence from a free-text name. */
    agencyKind: string | null;
    sovereignLaunch: boolean;
    /** null = country never indexed for astronauts; number = real count (incl. 0). */
    astronautsCount: number | null;
    artemisMember: boolean;
    artemisSignedDate: string | null;
    ost: TreatyStatus | null;
    liability: TreatyStatus | null;
    instTrust: string | null;
    mediaTrust: string | null;
    langComplexity: string | null;
    strategyStatus: string | null;
    mobilePct: number | null;
    /* Fields recovered from the retired map_index.json. That
     * file was frozen with no generator, so it fabricated a
     * press-freedom band for 30 entities RSF does not rank and disagreed
     * with the dossier on 64 more. `null` here means the dossier itself has
     * no value, and every consumer must paint "No data" rather than guess. */
    pressFreedomTier: string | null;
    pressFreedomScore: number | null;
    scienceTrust: string | null;
    capabilityTier: string | null;
    // KPI inputs
    kpi: AtlasKpi;
    // Treaty signatory inputs
    lf?: AtlasLegalFramework;
}

export const ATLAS_INDEX = atlasRaw as unknown as Record<string, AtlasEntry>;

/** Lookup one country's compact atlas record by ISO-3 (case-insensitive). */
export function atlasFor(iso3: string): AtlasEntry | undefined {
    return iso3 ? ATLAS_INDEX[iso3.toUpperCase()] : undefined;
}
