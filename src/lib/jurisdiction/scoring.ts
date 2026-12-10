/**
 * Space Jurisdiction Decision Tool — scoring engine.
 *
 * This is the public, reproducible maths described in
 * docs/jurisdiction/METHODOLOGY.md, sections 5 to 8. It computes nothing
 * until the caller supplies weights — the user owns the judgment, the
 * engine owns the arithmetic.
 *
 * The pipeline, for a set of countries and a set of user weights:
 *   1. apply hard filters         — knock out countries the user excludes
 *   2. score each metric on its FIXED absolute anchor scale (0 to 100)
 *   3. dimension score            — mean of the available scored metrics
 *   4. country total              — the COVERAGE-AWARE user-weighted mean
 *   5. gap badge                  — hold thin countries out of the shortlist
 *
 * ABSOLUTE ANCHORED SCORING. A numeric metric is mapped onto 0 to 100
 * against a PUBLISHED, FIXED real-world range (fields.ts METRIC_ANCHORS),
 * not min-maxed across the countries on screen. This is the core
 * reliability fix: a country's score no longer moves when a peer is added
 * or removed, and a genuine extreme (the United States on fee size or VC
 * volume) is no longer sunk for being the extreme. The result is a stable,
 * defensible "how good is this regime in real terms" figure. A gap is never
 * scored at the metric level — it is excluded from its dimension mean.
 *
 * COVERAGE-AWARE TOTAL (data-trust fix). A weighted dimension with no data
 * no longer silently drops out of the country total. If it dropped out,
 * a data-sparse country would float up the ranking purely because its
 * weaknesses are unmeasured — its score would rest only on the dimensions
 * where it happens to have favourable data. Instead, a weighted dimension
 * that is a gap contributes a conservative "insufficient evidence" floor
 * (GAP_FLOOR_SCORE) to the weighted mean while still counting in the
 * denominator. This is a SCORING choice, clearly labelled in the
 * methodology line — it never fabricates a per-cell value (the dossier
 * cells still read "No data"). A country whose total leans on this floor
 * carries its dimension coverage everywhere the score appears, and is
 * marked PROVISIONAL when coverage is below PROVISIONAL_COVERAGE.
 */

import {
    type JurisdictionProfile, type DimensionKey, type Weights,
    type Confidence, type Cell, type InsuranceRegime, type LaunchSiteAccess,
    type NumRange, type LicenceFees, type IncentiveProgramme,
    type UNTreatyStatus, type DebrisRule,
    type ReviewTier, reviewTier,
    DIMENSIONS,
} from './schema';
import { METRIC_ANCHORS } from './fields';

// ─── Published parameters ─────────────────────────────────────────────

/** A score given when a numeric metric has no spread (one value, or all equal). */
export const NEUTRAL_SCORE = 50;

/**
 * The conservative "insufficient evidence" floor applied to a *weighted*
 * dimension that has no data, when computing the coverage-aware country
 * total (METHODOLOGY §8 — gap handling). It is the midpoint between zero
 * and the neutral score: a gap is treated as weak-but-not-worst evidence,
 * so it pulls the total down rather than vanishing from the average. This
 * is a published scoring parameter, NOT a fabricated per-cell value — the
 * underlying cells stay explicit gaps ("No data") in the dossier.
 */
export const GAP_FLOOR_SCORE = 25;

/**
 * A country whose dimension coverage is below this (of the 10 dimensions)
 * is PROVISIONAL: its total leans on the conservative gap floor for the
 * unmeasured dimensions, so it must not masquerade as a confident,
 * full-data score. Surfaced as a muted ▵ treatment with a tooltip.
 */
export const PROVISIONAL_COVERAGE = 8;

/** The full count of weighted decision dimensions. */
export const DIMENSION_COUNT = DIMENSIONS.length;

/** A dimension counts as data-thin past this gap ratio (METHODOLOGY §8). */
export const GAP_BADGE_THRESHOLD = 0.40;

/** A weight at or above this is a "high priority" dimension (METHODOLOGY §8). */
export const HIGH_PRIORITY_WEIGHT = 7;

/**
 * The explicit, published categorical and boolean value-to-score maps
 * (METHODOLOGY §5). Every map is here so the maths can be audited in one
 * place rather than read out of the code.
 */
export const CATEGORICAL_MAPS = {
    operatorLiability: { limited: 100, unlimited: 35 },
    fullForeignOwnership: { yes: 100, restricted: 50, no: 0 },
    /**
     * Insurance regime, scored on the burden and predictability of cover.
     * none: no mandatory cover, lowest cost. fixed-minimum: a known, bounded
     * figure. formula-per-mission: a published method, predictable but can
     * run high. discretionary: set case by case, the least plannable.
     */
    insuranceRegime: {
        'none': 100, 'fixed-minimum': 70, 'formula-per-mission': 55, 'discretionary': 40,
    },
    /** Domestic launch site: operational, in development, or none. */
    launchSiteAccess: {
        'domestic-operational': 100, 'domestic-developing': 55, 'none': 20,
    },
    /** Debris-mitigation regime, scored on regulatory predictability: a
     * published rule (binding or guidelines) gives an operator certainty;
     * no rule leaves the compliance baseline open. */
    debrisMitigationRule: { binding: 100, guidelines: 60, none: 0 },
    /** Booleans: the score is the value that helps the venture (METHODOLOGY §5). */
    booleanTrueHelps: { true: 100, false: 0 },
    booleanTrueHurts: { true: 0, false: 100 },
} as const;

// ─── The scored-metric registry ───────────────────────────────────────

type Direction = 'higher' | 'lower';

interface NumericScoring {
    kind: 'numeric';
    /** Whether a larger raw value is better for the venture. */
    direction: Direction;
}
interface DirectScoring {
    kind: 'direct';
}

interface MetricDef {
    key: string;
    label: string;
    dimension: DimensionKey;
    /** The cell this metric reads — used for confidence and gap detection. */
    cell: (p: JurisdictionProfile) => Cell<unknown>;
    /**
     * The metric value. For a numeric metric this is the raw scalar that
     * goes into min-max normalisation; for a direct metric it is already a
     * 0 to 100 score. `null` means the value is unusable (treated as a gap).
     */
    value: (p: JurisdictionProfile) => number | null;
    scoring: NumericScoring | DirectScoring;
}

const numeric = (direction: Direction): NumericScoring => ({ kind: 'numeric', direction });
const direct: DirectScoring = { kind: 'direct' };

/**
 * Every scored metric, grouped by dimension. The descriptive subfields are
 * deliberately absent — they are shown to the user but never scored.
 */
export const METRIC_DEFS: MetricDef[] = [
    // ── Dim 1 — licensing ──
    {
        key: 'licenceTimelineMonths', label: 'Licence timeline', dimension: 'licensing',
        cell: p => p.licensing.licenceTimelineMonths,
        value: p => (p.licensing.licenceTimelineMonths.value as NumRange | null)?.median ?? null,
        scoring: numeric('lower'),
    },
    {
        key: 'licenceFees', label: 'Licence fees', dimension: 'licensing',
        cell: p => p.licensing.licenceFees,
        value: p => {
            const f = p.licensing.licenceFees.value as LicenceFees | null;
            return f ? f.applicationEur + f.annualEur : null;
        },
        scoring: numeric('lower'),
    },
    {
        key: 'recentComparableLicences', label: 'Proven recent licences', dimension: 'licensing',
        cell: p => p.licensing.recentComparableLicences,
        value: p => {
            const v = p.licensing.recentComparableLicences.value as { any: boolean } | null;
            return v ? (v.any ? 100 : 0) : null;
        },
        scoring: direct,
    },

    // ── Dim 2 — spectrum ──
    {
        key: 'parallelFiling', label: 'Parallel spectrum filing', dimension: 'spectrum',
        cell: p => p.spectrum.parallelFiling,
        value: p => boolScore(p.spectrum.parallelFiling.value as boolean | null, 'helps'),
        scoring: direct,
    },
    {
        key: 'ituCoordinationMonths', label: 'ITU coordination time', dimension: 'spectrum',
        cell: p => p.spectrum.ituCoordinationMonths,
        value: p => p.spectrum.ituCoordinationMonths.value as number | null,
        scoring: numeric('lower'),
    },
    {
        key: 'processingRoundsBlock', label: 'Processing rounds block', dimension: 'spectrum',
        cell: p => p.spectrum.processingRoundsBlock,
        value: p => boolScore(p.spectrum.processingRoundsBlock.value as boolean | null, 'hurts'),
        scoring: direct,
    },

    // ── Dim 3 — liability ──
    {
        key: 'operatorLiability', label: 'Operator liability', dimension: 'liability',
        cell: p => p.liability.operatorLiability,
        value: p => {
            const v = p.liability.operatorLiability.value as 'limited' | 'unlimited' | null;
            return v ? CATEGORICAL_MAPS.operatorLiability[v] : null;
        },
        scoring: direct,
    },
    {
        key: 'insuranceRegime', label: 'Insurance regime', dimension: 'liability',
        cell: p => p.liability.insuranceRegime,
        value: p => {
            const v = p.liability.insuranceRegime.value as InsuranceRegime | null;
            return v ? CATEGORICAL_MAPS.insuranceRegime[v] : null;
        },
        scoring: direct,
    },
    {
        key: 'stateCapAbove', label: 'State liability cap', dimension: 'liability',
        cell: p => p.liability.stateCapAbove,
        value: p => boolScore(p.liability.stateCapAbove.value as boolean | null, 'helps'),
        scoring: direct,
    },

    // ── Dim 4 — ownership ──
    {
        key: 'fullForeignOwnership', label: 'Foreign ownership', dimension: 'ownership',
        cell: p => p.ownership.fullForeignOwnership,
        value: p => {
            const v = p.ownership.fullForeignOwnership.value as 'yes' | 'restricted' | 'no' | null;
            return v ? CATEGORICAL_MAPS.fullForeignOwnership[v] : null;
        },
        scoring: direct,
    },
    {
        key: 'spaceDualUseRestrictions', label: 'Dual-use FDI screening', dimension: 'ownership',
        cell: p => p.ownership.spaceDualUseRestrictions,
        value: p => boolScore(p.ownership.spaceDualUseRestrictions.value as boolean | null, 'hurts'),
        scoring: direct,
    },
    {
        key: 'oecdFdiIndex', label: 'OECD FDI restrictiveness', dimension: 'ownership',
        cell: p => p.ownership.oecdFdiIndex,
        value: p => p.ownership.oecdFdiIndex.value as number | null,
        scoring: numeric('lower'),
    },

    // ── Dim 5 — tax ──
    {
        key: 'corporateTaxEffectivePct', label: 'Effective corporate tax', dimension: 'tax',
        cell: p => p.tax.corporateTaxEffectivePct,
        value: p => p.tax.corporateTaxEffectivePct.value as number | null,
        scoring: numeric('lower'),
    },
    {
        key: 'rndIncentive', label: 'R&D incentive', dimension: 'tax',
        cell: p => p.tax.rndIncentive,
        value: p => {
            const v = p.tax.rndIncentive.value as IncentiveProgramme | null;
            return v ? (v.exists ? 100 : 0) : null;
        },
        scoring: direct,
    },
    {
        key: 'spaceGrantProgrammes', label: 'Space grant programmes', dimension: 'tax',
        cell: p => p.tax.spaceGrantProgrammes,
        value: p => (p.tax.spaceGrantProgrammes.value as string[] | null)?.length ?? null,
        scoring: numeric('higher'),
    },

    // ── Dim 6 — capital ──
    {
        key: 'spaceVcRaised24mEur', label: 'Space VC raised', dimension: 'capital',
        cell: p => p.capital.spaceVcRaised24mEur,
        value: p => p.capital.spaceVcRaised24mEur.value as number | null,
        scoring: numeric('higher'),
    },
    {
        key: 'specialisedFunds', label: 'Specialised funds', dimension: 'capital',
        cell: p => p.capital.specialisedFunds,
        value: p => p.capital.specialisedFunds.value as number | null,
        scoring: numeric('higher'),
    },
    {
        key: 'startupblinkComposite', label: 'Ecosystem index', dimension: 'capital',
        cell: p => p.capital.startupblinkComposite,
        value: p => p.capital.startupblinkComposite.value as number | null,
        scoring: numeric('higher'),
    },

    // ── Dim 7 — talent ──
    {
        key: 'engineeringGraduatesAnnual', label: 'Engineering graduates', dimension: 'talent',
        cell: p => p.talent.engineeringGraduatesAnnual,
        value: p => p.talent.engineeringGraduatesAnnual.value as number | null,
        scoring: numeric('higher'),
    },
    {
        key: 'spaceIndustryHeadcount', label: 'Industry headcount', dimension: 'talent',
        cell: p => p.talent.spaceIndustryHeadcount,
        value: p => p.talent.spaceIndustryHeadcount.value as number | null,
        scoring: numeric('higher'),
    },
    {
        key: 'seniorEngineerCostEur', label: 'Senior engineer cost', dimension: 'talent',
        cell: p => p.talent.seniorEngineerCostEur,
        value: p => p.talent.seniorEngineerCostEur.value as number | null,
        scoring: numeric('lower'),
    },

    // ── Dim 8 — export control ──
    {
        key: 'exportApprovalMonths', label: 'Export approval time', dimension: 'exportControl',
        cell: p => p.exportControl.exportApprovalMonths,
        value: p => p.exportControl.exportApprovalMonths.value as number | null,
        scoring: numeric('lower'),
    },
    {
        key: 'deemedExportProvisions', label: 'Deemed-export provisions', dimension: 'exportControl',
        cell: p => p.exportControl.deemedExportProvisions,
        value: p => boolScore(p.exportControl.deemedExportProvisions.value as boolean | null, 'hurts'),
        scoring: direct,
    },
    // secondarySanctionsRisk is a descriptive cell, not a scored metric: a
    // documented judgement is deliberately kept out of the maths (METHODOLOGY §5).

    // ── Dim 9 — launch access ──
    {
        key: 'launchSiteAccess', label: 'Launch site access', dimension: 'launchAccess',
        cell: p => p.launchAccess.launchSiteAccess,
        value: p => {
            const v = p.launchAccess.launchSiteAccess.value as LaunchSiteAccess | null;
            return v ? CATEGORICAL_MAPS.launchSiteAccess[v] : null;
        },
        scoring: direct,
    },
    {
        key: 'govProcurementProgramme', label: 'Government procurement', dimension: 'launchAccess',
        cell: p => p.launchAccess.govProcurementProgramme,
        value: p => {
            const v = p.launchAccess.govProcurementProgramme.value as IncentiveProgramme | null;
            return v ? (v.exists ? 100 : 0) : null;
        },
        scoring: direct,
    },
    {
        key: 'anchorCustomerContracts', label: 'Anchor customers', dimension: 'launchAccess',
        cell: p => p.launchAccess.anchorCustomerContracts,
        value: p => (p.launchAccess.anchorCustomerContracts.value as string[] | null)?.length ?? null,
        scoring: numeric('higher'),
    },

    // ── Dim 10 — governance ──
    {
        key: 'unTreaties', label: 'UN space treaties', dimension: 'governance',
        cell: p => p.governance.unTreaties,
        value: p => {
            const v = p.governance.unTreaties.value as UNTreatyStatus | null;
            return v
                ? [v.outerSpace, v.rescue, v.liability, v.registration, v.moon].filter(Boolean).length
                : null;
        },
        scoring: numeric('higher'),
    },
    {
        key: 'debrisMitigationRule', label: 'Debris mitigation rules', dimension: 'governance',
        cell: p => p.governance.debrisMitigationRule,
        value: p => {
            const v = p.governance.debrisMitigationRule.value as DebrisRule | null;
            return v ? CATEGORICAL_MAPS.debrisMitigationRule[v] : null;
        },
        scoring: direct,
    },
];

/** Boolean to score, by whether `true` helps or hurts the venture. */
function boolScore(v: boolean | null, sense: 'helps' | 'hurts'): number | null {
    if (v == null) return null;
    if (sense === 'helps') return v ? 100 : 0;
    return v ? 0 : 100;
}

const METRICS_BY_DIMENSION: Record<DimensionKey, MetricDef[]> =
    Object.fromEntries(
        DIMENSIONS.map(d => [d.key, METRIC_DEFS.filter(m => m.dimension === d.key)]),
    ) as Record<DimensionKey, MetricDef[]>;

// ─── Result types ─────────────────────────────────────────────────────

export interface MetricScore {
    key: string;
    label: string;
    /** 0 to 100, or null when the underlying cell is a gap or not applicable. */
    score: number | null;
    confidence: Confidence;
    /** A research gap — a value that could not be verified. */
    isGap: boolean;
    /** The metric does not apply to this country (no such regime exists). */
    notApplicable: boolean;
}

export interface DimensionScore {
    key: DimensionKey;
    label: string;
    /** Mean of the available metric scores, or null if all are gaps. */
    score: number | null;
    metrics: MetricScore[];
    /** Fraction of scored metrics that are gaps (0 to 1). */
    gapRatio: number;
}

export interface CountryScore {
    iso3: string;
    name: string;
    /**
     * The COVERAGE-AWARE user-weighted total, 0 to 100. Weighted dimensions
     * with no data contribute the conservative GAP_FLOOR_SCORE rather than
     * dropping out, so a data-sparse country cannot outrank a data-rich one
     * by omission. This is the figure shown everywhere and used for ranking.
     */
    total: number;
    /**
     * The legacy "favourable-data-only" total: the weighted mean over the
     * weighted dimensions that have data, with gaps dropped entirely. Kept
     * for transparency / methodology display only — never used for ranking.
     */
    rawTotal: number;
    /** How many of the 10 dimensions actually have a score (the rest are gaps). */
    coverage: number;
    /** Total weighted dimensions considered (10). */
    coverageTotal: number;
    /**
     * True when coverage is below PROVISIONAL_COVERAGE: the total leans on
     * the conservative gap floor, so it is flagged rather than presented as
     * a confident full-data score.
     */
    provisional: boolean;
    dimensions: DimensionScore[];
    /** True when a high-priority dimension is too thin to score fairly. */
    insufficientData: boolean;
    /** The high-priority dimensions that triggered the badge. */
    thinDimensions: DimensionKey[];
    /**
     * The profile's honest review tier ('reviewed' | 'researched' | 'skeleton').
     * Carried on the score so every ranked surface can flag a skeleton-tier
     * row — its total rests largely on the conservative gap floor — rather
     * than letting it sit indistinguishably beside a fully researched country.
     */
    tier: ReviewTier;
}

export interface ExcludedCountry {
    iso3: string;
    name: string;
    reasons: string[];
}

export interface RankingResult {
    /** Scored countries that pass the data-sufficiency check, best first. */
    ranked: CountryScore[];
    /** Scored but held out of the shortlist as too thin (METHODOLOGY §8). */
    flagged: CountryScore[];
    /** Removed by a hard filter before scoring, with the reason. */
    excluded: ExcludedCountry[];
}

// ─── Hard filters ─────────────────────────────────────────────────────

export interface HardFilters {
    /** Drop any country with no comprehensive national space law. */
    requireNationalSpaceLaw?: boolean;
    /** Drop any country that does not allow full foreign ownership. */
    requireFullForeignOwnership?: boolean;
    /** Drop any country whose operators carry unlimited liability. */
    excludeUnlimitedLiability?: boolean;
    /** Drop any country whose secondary-sanctions risk exceeds this level. */
    maxSecondarySanctionsRisk?: 'low' | 'medium' | 'high';
}

const RISK_RANK: Record<'low' | 'medium' | 'high', number> = { low: 0, medium: 1, high: 2 };

/** Test one country against the hard filters; returns the reasons it fails. */
function filterReasons(p: JurisdictionProfile, f: HardFilters): string[] {
    const reasons: string[] = [];
    if (f.requireNationalSpaceLaw && p.licensing.hasNationalLaw.value !== true) {
        reasons.push('No comprehensive national space law');
    }
    if (f.requireFullForeignOwnership && p.ownership.fullForeignOwnership.value !== 'yes') {
        reasons.push('Full foreign ownership not available');
    }
    if (f.excludeUnlimitedLiability && p.liability.operatorLiability.value === 'unlimited') {
        reasons.push('Operators carry unlimited liability');
    }
    if (f.maxSecondarySanctionsRisk) {
        const risk = p.exportControl.secondarySanctionsRisk.value;
        if (risk && RISK_RANK[risk] > RISK_RANK[f.maxSecondarySanctionsRisk]) {
            reasons.push(`Secondary-sanctions risk is ${risk}`);
        }
    }
    return reasons;
}

// ─── Absolute-anchored scoring ────────────────────────────────────────

/** Clamp to the 0 to 100 score range. */
function clamp100(x: number): number {
    return x < 0 ? 0 : x > 100 ? 100 : x;
}

/**
 * Map ONE raw numeric value onto 0 to 100 against its FIXED published anchor
 * (fields.ts METRIC_ANCHORS) — independent of any other country. `best`
 * scores 100, `worst` scores 0, the result is clamped. This is the core
 * fix: scores no longer move when peers are added or removed, and a genuine
 * extreme is no longer sunk for being the extreme.
 *
 * A 'linear' anchor interpolates linearly between best and worst (in either
 * direction — `best` may be the smaller or the larger raw value). A 'log'
 * anchor (used for order-of-magnitude metrics) uses log1p(x)/log1p(best),
 * so mid-sized values are not crushed to near zero by a giant.
 *
 * A metric with no registered anchor is a configuration error; we fall back
 * to NEUTRAL_SCORE rather than throw, so a future metric without an anchor
 * is visibly neutral rather than crashing the engine.
 */
function anchorScore(metricKey: string, value: number): number {
    const a = METRIC_ANCHORS[metricKey];
    if (!a) return NEUTRAL_SCORE;
    if (a.scale === 'log') {
        // best is the cap scoring 100; worst is (in practice) 0 scoring 0.
        const denom = Math.log1p(a.best - a.worst);
        if (denom <= 0) return NEUTRAL_SCORE;
        return clamp100((100 * Math.log1p(Math.max(0, value - a.worst))) / denom);
    }
    const span = a.best - a.worst;
    if (span === 0) return NEUTRAL_SCORE;
    return clamp100((100 * (value - a.worst)) / span);
}

/**
 * Score one numeric metric for every country against its absolute anchor.
 * Returns a per-index array of 0 to 100 scores (null where the raw is null).
 * Direction is carried by the anchor's best/worst ordering, so the metric's
 * declared `direction` is now informational only.
 */
function scoreNumeric(metricKey: string, raws: (number | null)[]): (number | null)[] {
    return raws.map(x => (x == null ? null : anchorScore(metricKey, x)));
}

// ─── The engine ───────────────────────────────────────────────────────

/**
 * Rank a set of jurisdictions for a set of user weights and hard filters.
 *
 * Pure: the same inputs always give the same output, and the result is
 * fully reproducible from the published dataset and this code.
 */
export function rankJurisdictions(
    profiles: JurisdictionProfile[],
    weights: Weights,
    filters: HardFilters = {},
): RankingResult {
    // 1. Hard filters — remove knocked-out countries before anything else.
    const excluded: ExcludedCountry[] = [];
    const survivors: JurisdictionProfile[] = [];
    for (const p of profiles) {
        const reasons = filterReasons(p, filters);
        if (reasons.length > 0) excluded.push({ iso3: p.iso3, name: p.name, reasons });
        else survivors.push(p);
    }

    // 2. Score every metric. Direct metrics are already 0 to 100; numeric
    //    metrics map onto their FIXED published anchor scale (METRIC_ANCHORS)
    //    — never min-maxed across the on-screen set, so a country's score is
    //    stable when peers change and an extreme is not sunk for being one.
    const metricScores = new Map<string, (number | null)[]>();
    for (const def of METRIC_DEFS) {
        const raws = survivors.map(def.value);
        metricScores.set(
            def.key,
            def.scoring.kind === 'numeric'
                ? scoreNumeric(def.key, raws)
                : raws,
        );
    }

    // 3 & 4. Dimension scores and the weighted country total.
    const totalWeight = DIMENSIONS.reduce((s, d) => s + (weights[d.key] || 0), 0);
    const scored: CountryScore[] = survivors.map((p, i) => {
        const dimensions: DimensionScore[] = DIMENSIONS.map(dim => {
            const defs = METRICS_BY_DIMENSION[dim.key];
            const metrics: MetricScore[] = defs.map(def => {
                const cell = def.cell(p);
                const notApplicable = cell.confidence === 'not-applicable';
                const unscored = notApplicable
                    || cell.confidence === 'gap' || cell.value == null;
                const score = unscored ? null : (metricScores.get(def.key)![i] ?? null);
                return {
                    key: def.key, label: def.label,
                    score, confidence: cell.confidence,
                    isGap: score == null && !notApplicable,
                    notApplicable,
                };
            });
            const available = metrics.map(m => m.score).filter((s): s is number => s != null);
            // gapRatio counts research gaps over the metrics that actually
            // apply — a 'not-applicable' metric is a finding, not a gap.
            const applicable = metrics.filter(m => !m.notApplicable);
            const gapRatio = applicable.length === 0 ? 0
                : applicable.filter(m => m.isGap).length / applicable.length;
            return {
                key: dim.key, label: dim.label,
                score: available.length === 0 ? null
                    : available.reduce((s, x) => s + x, 0) / available.length,
                metrics, gapRatio,
            };
        });

        // Country total — the COVERAGE-AWARE user-weighted mean. Every
        // dimension that carries weight stays in the denominator; one with
        // no data contributes the conservative GAP_FLOOR_SCORE to the
        // numerator rather than dropping out. This stops a data-sparse
        // country from floating up the ranking because its weaknesses are
        // unmeasured. `rawTotal` keeps the old favourable-data-only figure
        // for transparency, and `coverage` reports how many dimensions are
        // actually backed by data.
        let num = 0, den = 0;            // coverage-aware
        let rawNum = 0, rawDen = 0;      // favourable-data-only (legacy)
        let coverage = 0;
        for (const d of dimensions) {
            const w = weights[d.key] || 0;
            if (d.score != null) coverage++;
            if (w > 0) {
                den += w;
                if (d.score != null) {
                    num += w * d.score;
                    rawNum += w * d.score;
                    rawDen += w;
                } else {
                    num += w * GAP_FLOOR_SCORE;
                }
            }
        }
        const total = den > 0 ? num / den : 0;
        const rawTotal = rawDen > 0 ? rawNum / rawDen : 0;

        // Gap badge — a high-priority dimension that is too thin to score fairly.
        const thinDimensions = dimensions
            .filter(d => (weights[d.key] || 0) >= HIGH_PRIORITY_WEIGHT
                && d.gapRatio > GAP_BADGE_THRESHOLD)
            .map(d => d.key);

        return {
            iso3: p.iso3, name: p.name,
            total, rawTotal,
            coverage, coverageTotal: DIMENSION_COUNT,
            provisional: coverage < PROVISIONAL_COVERAGE,
            dimensions,
            insufficientData: thinDimensions.length > 0, thinDimensions,
            tier: reviewTier(p),
        };
    });

    // 5. Split the shortlist from the data-thin countries; sort each by total.
    const byTotal = (a: CountryScore, b: CountryScore) => b.total - a.total;
    const ranked = scored.filter(c => !c.insufficientData).sort(byTotal);
    const flagged = scored.filter(c => c.insufficientData).sort(byTotal);

    void totalWeight; // totalWeight is informational; per-country denominators are used.
    return { ranked, flagged, excluded };
}

/** True when no dimension carries any weight — nothing can be ranked yet. */
export function weightsAreEmpty(weights: Weights): boolean {
    return DIMENSIONS.every(d => (weights[d.key] || 0) === 0);
}

// ─── Explanatory readouts (no maths change) ───────────────────────────

/** A dimension named for a plain-language "leads / weak because" readout. */
export interface ContributorDim {
    key: DimensionKey;
    label: string;
    /** The dimension's 0 to 100 sub-score (always present for a contributor). */
    score: number;
}

/**
 * The "leads because / weak because" of a country score, in plain language.
 *
 * Purely a READOUT over the per-dimension sub-scores already computed in
 * `rankJurisdictions` (CountryScore.dimensions). It changes no arithmetic:
 * it only sorts the dimensions that HAVE data by their sub-score and names
 * the strongest few and the weakest few, so the headline number is no
 * longer mysterious. Gap dimensions (score null) are not named on either
 * side — an unmeasured dimension is neither a proven strength nor a proven
 * weakness, and the coverage chip already speaks for them.
 *
 * `strong` is high-score-first, `weak` is low-score-first; each is capped
 * so the rail row stays compact. A dimension never appears on both sides
 * (the split is by rank within the same sorted list, with a midpoint guard
 * so a country with only one or two scored dimensions does not call the
 * same dimension both strong and weak).
 */
export function topContributors(
    score: CountryScore,
    opts: { maxStrong?: number; maxWeak?: number } = {},
): { strong: ContributorDim[]; weak: ContributorDim[] } {
    const maxStrong = opts.maxStrong ?? 3;
    const maxWeak = opts.maxWeak ?? 2;
    const scored: ContributorDim[] = score.dimensions
        .filter((d): d is typeof d & { score: number } => d.score != null)
        .map(d => ({ key: d.key, label: d.label, score: d.score }));
    if (scored.length === 0) return { strong: [], weak: [] };

    const byHigh = [...scored].sort((a, b) => b.score - a.score);
    const strong = byHigh.slice(0, Math.min(maxStrong, scored.length));
    // Weak is the tail, low-first, but never overlapping the strong head:
    // with few scored dimensions the head can already cover the tail.
    const strongKeys = new Set(strong.map(d => d.key));
    const weak = [...scored]
        .sort((a, b) => a.score - b.score)
        .filter(d => !strongKeys.has(d.key))
        .slice(0, maxWeak);
    return { strong, weak };
}
