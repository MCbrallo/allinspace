/**
 * Coverage ledger loader.
 *
 * Typed access to `database/coverage.json`, emitted at build time by
 * scripts/coverage_ledger.mjs. Embodies the "static but honest" policy:
 * the real coverage of each dossier metric, measured against the 208
 * dossier countries, so the UI can say "46 of 208 · why" instead of
 * silently implying full coverage.
 *
 * Consumers: the dossier CoverageBadge today; /sources and /methodology
 * later (this module is the single typed entry point for all of them).
 */

import coverageRaw from './database/coverage.json';

/** One metric's coverage truth. `covered` of `total` countries have a
 *  real value; `note` is the honest one-line "why" for the badge. */
export interface MetricCoverage {
    /** Human-readable metric name, e.g. "Space budget". */
    label: string;
    /** Countries shown a real value for this metric. */
    covered: number;
    /** Denominator · 208 dossier countries (or 8 for treaty instruments). */
    total: number;
    /** One-line honest explanation of the gap · badge tooltip text. */
    note: string;
    /** For datasets keyed outside ISO-3 (ground stations, budgets), how
     *  many of `covered` fall inside the 208 dossier set. Optional. */
    coveredInDossier?: number;
}

/** The metric keys the ledger tracks · matches coverage.json. */
export type CoverageMetricKey =
    | 'space_budget'
    | 'jurisdiction_score'
    | 'ground_stations'
    | 'satellites_owner_state'
    | 'astronauts'
    | 'launch_sites'
    | 'space_agency'
    | 'national_strategy'
    | 'un_treaty_status'
    | 'treaty_signatories';

export interface CoverageLedger {
    /** ISO date the ledger was generated (build time). */
    generatedAt: string;
    /** The 208 dossier countries · the standard denominator. */
    total: number;
    /** Provenance note for the whole ledger. */
    note: string;
    metrics: Record<CoverageMetricKey, MetricCoverage>;
}

const LEDGER = coverageRaw as CoverageLedger;

/** The whole coverage ledger. */
export function coverageLedger(): CoverageLedger {
    return LEDGER;
}

/** Coverage for one metric, or null if the key is unknown. */
export function coverageFor(metric: CoverageMetricKey): MetricCoverage | null {
    return LEDGER.metrics[metric] ?? null;
}

/** The standard denominator · 208 dossier countries. */
export const COVERAGE_TOTAL = LEDGER.total;
