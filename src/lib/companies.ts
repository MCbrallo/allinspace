/**
 * Company / organisation entity API.
 *
 *   companyFor(id)               · merged record (featured ∪ wikidata)
 *   findCompanyByName(needle)    · pivot resolver · returns the record
 *                                  whose name / altName matches the
 *                                  free-form string sitting in a
 *                                  SatelliteRecord.manufacturer or
 *                                  the country dossier's agency_name
 *   tiersFor(id)                 · which tier carries the record ·
 *                                  used by the ficha's tier badge
 *
 * Two data tiers (see companyTypes.ts for the contract):
 *
 *   1 · FEATURED   ~15 hand-curated entries with acronym altNames,
 *                  mission narrative, products and citations
 *   2 · WIKIDATA   ~722 entries from a single SPARQL query, ingested
 *                  via npm run ingest:companies
 *
 * Merge rule · featured wins field-by-field over Wikidata, except
 * the Wikidata id stays as the primary key (so the SPARQL re-run
 * does not orphan featured records on label changes).
 */

import { FEATURED_COMPANIES } from './database/featuredCompanies';
import companiesData from './database/companies.wikidata.json';
import type { CompanyRecord } from './companyTypes';

const WD: Record<string, CompanyRecord> = companiesData as unknown as Record<string, CompanyRecord>;

/** Look up a company by its slug. Merges featured over Wikidata so
 *  the richer record wins where both tiers carry data. Synchronous ·
 *  every dataset lives in JSON imported at module init. */
export function companyFor(id: string): CompanyRecord | null {
    const wd = WD[id];
    const featured = FEATURED_COMPANIES[id];
    if (!wd && !featured) return null;
    if (!featured) return wd;
    if (!wd) return featured;
    // Field-by-field merge · undefined-aware so a missing featured
    // field falls through to the Wikidata value instead of nulling it.
    const merged: CompanyRecord = { ...wd };
    for (const k of Object.keys(featured) as (keyof CompanyRecord)[]) {
        const v = featured[k];
        if (v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0)) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (merged as any)[k] = v;
        }
    }
    return merged;
}

/** Whether either tier carries the record. Featured implies enriched
 *  prose (mission note + sources). Wikidata implies the structured
 *  fields (country, HQ, founded, products). Both can be true. */
export function tiersFor(id: string): { featured: boolean; wikidata: boolean } {
    return {
        featured: id in FEATURED_COMPANIES,
        wikidata: id in WD,
    };
}

/* ── Name → company index ──────────────────────────────────────
 * Lazy-built once per session. The pivot resolver matches against
 * every name / altName / Wikipedia URL slug a record exposes ·
 * normalised to lowercase ASCII with whitespace collapsed so
 * "Lockheed Martin Space" matches the "Lockheed Martin" entity.
 *
 * Strict policy · exact match only (after normalisation). No fuzzy /
 * Levenshtein matching · the user explicitly asked for strict to
 * avoid wrong pivots. A miss returns null and the field stays as
 * non-clickable text.
 */
let NAME_INDEX: Map<string, string> | null = null;

function normaliseName(s: string): string {
    return s
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[.,'"’]+/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function buildNameIndex(): Map<string, string> {
    const idx = new Map<string, string>();
    const add = (raw: string | undefined, id: string) => {
        if (!raw) return;
        const n = normaliseName(raw);
        if (n && !idx.has(n)) idx.set(n, id);
    };
    // Featured first · its altNames carry the acronyms and we want
    // those to win the index slot if both layers offer the same key.
    for (const [id, rec] of Object.entries(FEATURED_COMPANIES)) {
        add(rec.name, id);
        rec.altNames?.forEach(n => add(n, id));
    }
    for (const [id, rec] of Object.entries(WD)) {
        add(rec.name, id);
        rec.altNames?.forEach(n => add(n, id));
    }
    return idx;
}

/**
 * Pivot resolver · take a free-form organisation name (from a
 * SatelliteRecord.manufacturer or a country agency_name field) and
 * return the matching CompanyRecord, or null when no entity in the
 * catalogue matches strictly. Used by SatelliteDetail and
 * CountryCompact to decide whether to render an inline pivot link or
 * leave the field as plain text.
 *
 * The needle may carry multiple values separated by " · " (the join
 * we use when Wikidata returns multiple operators / manufacturers
 * per satellite). We try each piece in order and return the first
 * hit · this is intentional: the primary manufacturer / operator is
 * conventionally listed first in those joined strings.
 */
export function findCompanyByName(needle: string): CompanyRecord | null {
    if (!needle) return null;
    if (!NAME_INDEX) NAME_INDEX = buildNameIndex();
    for (const piece of needle.split(' · ')) {
        const n = normaliseName(piece);
        if (!n) continue;
        const id = NAME_INDEX.get(n);
        if (id) return companyFor(id);
    }
    return null;
}
