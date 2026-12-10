/**
 * Field metadata for the jurisdiction comparator.
 *
 * The schema's ten dimensions hold 46 mandatory data cells (47 slots where
 * the optional liability fixed minimum applies). This file gives each cell a
 * human label and records its order, so the comparator can show every datum,
 * scored or descriptive, without hard-coding the layout.
 */

import type { DimensionKey } from './schema';

// ─── Absolute anchor scales for numeric metrics ───────────────────────

/**
 * The published, FIXED real-world anchor scale for one numeric metric.
 *
 * Every numeric scored metric maps its raw value onto 0 to 100 against a
 * documented {best, worst} range that does NOT depend on the other
 * countries on screen. `best` scores 100, `worst` scores 0, and the result
 * is clamped to [0, 100]. This is the single auditable place these scales
 * live — the published scale IS the methodology (see METHODOLOGY.md §5).
 *
 * Why absolute, not relative min-max: a min-max over the on-screen set
 * makes a country's score move when peers are added or removed, and sinks
 * a genuine extreme (e.g. the United States on fee size or VC volume) for
 * being the extreme rather than for being worse. An absolute anchor gives a
 * stable, defensible "how good is this regime in real terms" number.
 *
 * `scale`:
 *   - 'linear' — score falls off linearly between best and worst.
 *   - 'log'    — score uses log1p(x) / log1p(worst) (best is implicitly 0).
 *     Used where the raw distribution spans orders of magnitude (VC raised,
 *     graduate counts, industry headcount): a linear cap would crush every
 *     mid-sized ecosystem to near zero just because one or two giants exist.
 *     For a log scale `best` is the value scoring 100 (the published cap)
 *     and `worst` is the value scoring 0 (always 0 in practice).
 */
export interface MetricAnchor {
    /** The raw value that scores 100. */
    best: number;
    /** The raw value that scores 0. */
    worst: number;
    scale: 'linear' | 'log';
    /** One line on why this range is defensible — surfaced in the methodology. */
    rationale: string;
}

/**
 * The absolute anchor for every numeric scored metric, keyed by metric key
 * (scoring.ts METRIC_DEFS). Categorical and boolean metrics are NOT here —
 * they map through the fixed CATEGORICAL_MAPS in scoring.ts.
 *
 * Ranges are grounded in the real distribution of the 58-country dataset
 * (see docs/jurisdiction/METHODOLOGY.md §5.1 for the per-metric table) and
 * in published real-world bounds, with deliberate head-room so a future
 * country cannot blow past 100. Where a metric is a COST the venture wants
 * lower (seniorEngineerCostEur), the direction is preserved: best is the
 * cheap end, worst the expensive end.
 */
export const METRIC_ANCHORS: Record<string, MetricAnchor> = {
    // ── licensing ──
    licenceTimelineMonths: {
        best: 0, worst: 24, scale: 'linear',
        rationale: 'An instant licence scores 100; a two-year wait (the slow end of a contested NGSO or new-regime path) scores 0.',
    },
    licenceFees: {
        // applicationEur + annualEur, in EUR.
        best: 0, worst: 200_000, scale: 'linear',
        rationale: 'A free regime scores 100; EUR 200k of combined application plus annual fee scores 0 (the dataset tops out near EUR 150k; head-room left for heavier NGSO regimes).',
    },

    // ── spectrum ──
    ituCoordinationMonths: {
        best: 0, worst: 84, scale: 'linear',
        rationale: 'Zero coordination scores 100; the 7-year (84-month) ITU bring-into-use horizon scores 0. Currently a gap for almost every country.',
    },

    // ── ownership ──
    oecdFdiIndex: {
        // 0 fully open, 1 fully closed; lower is better.
        best: 0, worst: 0.5, scale: 'linear',
        rationale: 'A fully open FDI regime (index 0) scores 100; an index of 0.5 (heavily restricted; the dataset max is ~0.36) scores 0.',
    },

    // ── tax ──
    corporateTaxEffectivePct: {
        best: 0, worst: 35, scale: 'linear',
        rationale: 'A 0% effective rate scores 100; 35% scores 0, covering the global spread of effective corporate tax.',
    },
    spaceGrantProgrammes: {
        // count of national space grant programmes.
        best: 5, worst: 0, scale: 'linear',
        rationale: 'Five or more active national space grant programmes scores 100; none scores 0.',
    },

    // ── capital ──
    spaceVcRaised24mEur: {
        // EUR raised over trailing 24 months; log because it spans 1.7M to 20bn.
        best: 20_000_000_000, worst: 0, scale: 'log',
        rationale: 'Log scale: EUR 20bn of trailing-24-month space VC (the US, the global ceiling) scores 100; a log curve so mid-sized ecosystems are not crushed to zero by the two giants.',
    },
    specialisedFunds: {
        best: 15, worst: 0, scale: 'linear',
        rationale: 'Fifteen space-dedicated funds scores 100 (the US tops the set at 13); none scores 0.',
    },
    startupblinkComposite: {
        // StartupBlink composite total; spans ~1 to 215.
        best: 220, worst: 0, scale: 'log',
        rationale: 'Log scale against a 220 cap (US composite ~215); a linear cap would flatten every smaller ecosystem to near zero.',
    },

    // ── talent ──
    engineeringGraduatesAnnual: {
        best: 300_000, worst: 0, scale: 'log',
        rationale: 'Log scale: 300k annual engineering graduates scores 100 (US ~296k; China larger but capped); log so a 40k-graduate country is not near-zero against the giants.',
    },
    spaceIndustryHeadcount: {
        best: 250_000, worst: 0, scale: 'log',
        rationale: 'Log scale: 250k space-industry jobs scores 100 (US ~222k); log so a 10k-headcount nation registers fairly.',
    },
    seniorEngineerCostEur: {
        // COST the venture wants LOWER for build cost; direction preserved.
        best: 20_000, worst: 200_000, scale: 'linear',
        rationale: 'A cost metric: EUR 20k senior-engineer cost scores 100 (cheapest in the set), EUR 200k scores 0. Lower build cost wins; the figure also tracks talent depth, but the published direction stays "lower is cheaper".',
    },

    // ── export control ──
    exportApprovalMonths: {
        best: 0, worst: 12, scale: 'linear',
        rationale: 'Same-day export clearance scores 100; a one-year wait scores 0.',
    },

    // ── launch access ──
    anchorCustomerContracts: {
        // count of anchor customer contracts.
        best: 4, worst: 0, scale: 'linear',
        rationale: 'Four or more named anchor-customer contracts scores 100; none scores 0.',
    },

    // ── governance ──
    unTreaties: {
        // count of the five UN space treaties ratified.
        best: 5, worst: 0, scale: 'linear',
        rationale: 'All five UN space treaties ratified scores 100; none scores 0.',
    },
};

/**
 * Per-dimension explainer copy for the simulator's ⓘ info affordances and
 * the dossier drill-down's "what this measures" line. Each entry says, in
 * the project copy style (simple, professional, no hyphens or dashes),
 * WHAT the dimension measures and HOW a higher sub-score is earned. Every
 * description is grounded in the scored sub-fields that actually feed the
 * dimension (see scoring.ts METRIC_DEFS), so the ⓘ never overclaims.
 */
export interface DimensionInfo {
    /** What the dimension measures, one or two sentences. */
    measures: string;
    /** What a higher 0 to 100 sub-score means for the venture. */
    higherMeans: string;
    /** The scored sub-field labels that feed this dimension, for the ⓘ footnote. */
    scoredFrom: string[];
}

export const DIMENSION_INFO: Record<DimensionKey, DimensionInfo> = {
    licensing: {
        measures: 'How fast, cheap and proven the path to a national space licence is. It reads the realistic licence timeline, the application and annual fees, and whether the regulator has actually authorised comparable operators in the last three years.',
        higherMeans: 'Higher means a quicker, cheaper authorisation that the regulator has demonstrably granted before.',
        scoredFrom: ['Licence timeline (months)', 'Licence fees', 'Recent comparable licences'],
    },
    spectrum: {
        measures: 'How workable the radio frequency and orbital filing route is. It reads whether the spectrum filing can run in parallel with the space licence, the ITU coordination time, and whether domestic processing rounds can block a new application.',
        higherMeans: 'Higher means filings move in parallel, coordinate faster, and are not held back by a domestic queue.',
        scoredFrom: ['Parallel spectrum filing', 'ITU coordination (months)', 'Processing rounds can block'],
    },
    liability: {
        measures: 'The operator exposure and the cost of mandatory cover. It reads whether operator liability is limited or unlimited, the insurance regime and its predictability, and whether the State caps liability above a threshold.',
        higherMeans: 'Higher means bounded, predictable liability with a lighter mandatory insurance burden.',
        scoredFrom: ['Operator liability', 'Insurance regime', 'State liability cap above'],
    },
    ownership: {
        measures: 'Whether a non national founder can own and structure the company freely. It reads whether full foreign ownership is allowed, whether space or dual use FDI screening applies, and the OECD FDI restrictiveness index.',
        higherMeans: 'Higher means a foreign founder can own the company outright with little investment screening friction.',
        scoredFrom: ['Full foreign ownership', 'Space and dual-use FDI screening', 'OECD FDI restrictiveness index'],
    },
    tax: {
        measures: 'The effective tax burden and the space specific support on offer. It reads the effective corporate tax rate, whether an R&D incentive exists, and the count of national space grant programmes.',
        higherMeans: 'Higher means a lower effective tax rate plus active R&D and space grant support.',
        scoredFrom: ['Corporate tax, effective (%)', 'R&D incentive', 'Space grant programmes'],
    },
    capital: {
        measures: 'How much space capital is active and how deep the ecosystem is. It reads space venture capital raised over the trailing 24 months, the number of specialised funds, and the StartupBlink ecosystem index.',
        higherMeans: 'Higher means more space capital, more specialised funds and a deeper startup ecosystem.',
        scoredFrom: ['Space VC raised, 24 months (EUR)', 'Specialised funds', 'StartupBlink composite index'],
    },
    talent: {
        measures: 'The supply and cost of engineering talent. It reads annual engineering graduates, the existing space industry headcount, and the cost of a senior engineer.',
        higherMeans: 'Higher means more engineers available at a lower senior engineer cost.',
        scoredFrom: ['Engineering graduates per year', 'Space industry headcount', 'Senior engineer cost (EUR)'],
    },
    exportControl: {
        measures: 'The friction the supply chain faces under export and sanctions regimes. It reads the export approval time and whether deemed export provisions control technology shared with foreign nationals.',
        higherMeans: 'Higher means faster export approvals and no deemed export burden on a foreign team.',
        scoredFrom: ['Export approval time (months)', 'Deemed-export provisions'],
    },
    launchAccess: {
        measures: 'Access to launch and to government anchor demand. It reads domestic launch site access, whether a government procurement programme exists, and the count of anchor customer contracts.',
        higherMeans: 'Higher means an operational domestic launch route and committed government anchor demand.',
        scoredFrom: ['Launch site access', 'Government procurement programme', 'Anchor customer contracts'],
    },
    governance: {
        measures: 'International legal standing and space governance posture. It reads how many of the five UN space treaties are ratified and whether the country has a binding debris mitigation rule.',
        higherMeans: 'Higher means broad treaty ratification and a clear, binding debris mitigation rule.',
        scoredFrom: ['UN space treaties ratified', 'Debris mitigation rules'],
    },
};

export interface FieldMeta {
    /** The cell key within its dimension object. */
    key: string;
    /** Human label shown in the comparator. */
    label: string;
    /** True when the cell feeds the dimension score (METHODOLOGY §6). */
    scored: boolean;
}

/** Every cell of every dimension, in display order. */
export const DIMENSION_FIELDS: Record<DimensionKey, FieldMeta[]> = {
    licensing: [
        { key: 'hasNationalLaw', label: 'National space law', scored: false },
        { key: 'lawYear', label: 'Law year', scored: false },
        { key: 'regulator', label: 'Regulator', scored: false },
        { key: 'licenceTimelineMonths', label: 'Licence timeline (months)', scored: true },
        { key: 'licenceFees', label: 'Licence fees', scored: true },
        { key: 'constellationAuthRequired', label: 'Constellation authorisation', scored: false },
        { key: 'recentComparableLicences', label: 'Recent comparable licences', scored: true },
        { key: 'applicableFrameworks', label: 'Applicable frameworks (no space law)', scored: false },
    ],
    spectrum: [
        { key: 'spectrumRegulator', label: 'Spectrum regulator', scored: false },
        { key: 'parallelFiling', label: 'Parallel spectrum filing', scored: true },
        { key: 'ituCoordinationMonths', label: 'ITU coordination (months)', scored: true },
        { key: 'processingRoundsBlock', label: 'Processing rounds can block', scored: true },
        { key: 'foreignSatMarketAccess', label: 'Foreign satellite market access', scored: false },
    ],
    liability: [
        { key: 'operatorLiability', label: 'Operator liability', scored: true },
        { key: 'insuranceRegime', label: 'Insurance regime', scored: true },
        /* Optional cell · present only where insuranceRegime is fixed-minimum.
         * Was collected in 6 profiles but never rendered (schema field missing
         * from this list · completed 2026-08-18). The renderer skips
         * profiles without it. */
        { key: 'fixedMinimumEur', label: 'Insurance fixed minimum (EUR)', scored: false },
        { key: 'stateCapAbove', label: 'State liability cap above', scored: true },
        { key: 'coveredOperatorExamples', label: 'Covered operator examples', scored: false },
    ],
    ownership: [
        { key: 'fullForeignOwnership', label: 'Full foreign ownership', scored: true },
        { key: 'spaceDualUseRestrictions', label: 'Space and dual-use FDI screening', scored: true },
        { key: 'localDirectorRequired', label: 'Local director required', scored: false },
        { key: 'oecdFdiIndex', label: 'OECD FDI restrictiveness index', scored: true },
    ],
    tax: [
        { key: 'corporateTaxNominalPct', label: 'Corporate tax, nominal (%)', scored: false },
        { key: 'corporateTaxEffectivePct', label: 'Corporate tax, effective (%)', scored: true },
        { key: 'rndIncentive', label: 'R&D incentive', scored: true },
        { key: 'vatLaunchAndData', label: 'VAT on launch and data', scored: false },
        { key: 'doubleTaxTreaties', label: 'Double-tax treaties', scored: false },
        { key: 'spaceGrantProgrammes', label: 'Space grant programmes', scored: true },
    ],
    capital: [
        { key: 'spaceVcRaised24mEur', label: 'Space VC raised, 24 months (EUR)', scored: true },
        { key: 'specialisedFunds', label: 'Specialised funds', scored: true },
        { key: 'publicAnchorInvestor', label: 'Public anchor investor', scored: false },
        { key: 'startupblinkComposite', label: 'StartupBlink composite index', scored: true },
    ],
    talent: [
        { key: 'engineeringGraduatesAnnual', label: 'Engineering graduates per year', scored: true },
        { key: 'spaceIndustryHeadcount', label: 'Space industry headcount', scored: true },
        { key: 'seniorEngineerCostEur', label: 'Senior engineer cost (EUR)', scored: true },
        { key: 'clusters', label: 'Clusters', scored: false },
    ],
    exportControl: [
        { key: 'regime', label: 'Export control regime', scored: false },
        { key: 'exportApprovalMonths', label: 'Export approval time (months)', scored: true },
        { key: 'deemedExportProvisions', label: 'Deemed-export provisions', scored: true },
        { key: 'secondarySanctionsRisk', label: 'Secondary sanctions risk', scored: false },
        { key: 'mtcr', label: 'MTCR status', scored: false },
        { key: 'wassenaar', label: 'Wassenaar status', scored: false },
    ],
    launchAccess: [
        { key: 'launchSiteAccess', label: 'Launch site access', scored: true },
        { key: 'govProcurementProgramme', label: 'Government procurement programme', scored: true },
        { key: 'anchorCustomerContracts', label: 'Anchor customer contracts', scored: true },
    ],
    governance: [
        { key: 'unTreaties', label: 'UN space treaties ratified', scored: true },
        { key: 'artemisAccords', label: 'Artemis Accords signatory', scored: false },
        { key: 'debrisMitigationRule', label: 'Debris mitigation rules', scored: true },
    ],
};

/**
 * Render any cell value as readable text. Handles every value shape used in
 * the schema. A null value is the caller's responsibility (it is a gap).
 */
export function formatCellValue(v: unknown): string {
    if (v == null) return 'No verifiable datum';
    if (typeof v === 'boolean') return v ? 'Yes' : 'No';
    if (typeof v === 'number') return v.toLocaleString('en-US');
    if (typeof v === 'string') return humaniseEnum(v);
    if (Array.isArray(v)) return v.length ? v.join('; ') : 'None';
    if (typeof v === 'object') {
        const o = v as Record<string, unknown>;
        if ('median' in o) return `${o.median} typical, range ${o.min} to ${o.max}`;
        if ('applicationEur' in o) {
            const a = (o.applicationEur as number).toLocaleString('en-US');
            const an = (o.annualEur as number).toLocaleString('en-US');
            return `Application EUR ${a}, annual EUR ${an}`;
        }
        if ('exists' in o) {
            return o.exists ? `Yes. ${o.detail}` : `No. ${o.detail}`;
        }
        if ('eu' in o) {
            const m = (k: string) => (o[k] ? 'yes' : 'no');
            return `EU ${m('eu')}, US ${m('us')}, UK ${m('uk')}`;
        }
        if ('outerSpace' in o) {
            const names: [string, string][] = [
                ['outerSpace', 'Outer Space'], ['rescue', 'Rescue'], ['liability', 'Liability'],
                ['registration', 'Registration'], ['moon', 'Moon'],
            ];
            const ratified = names.filter(([k]) => o[k]).map(([, n]) => n);
            return ratified.length
                ? `${ratified.length} of 5 ratified: ${ratified.join(', ')}`
                : '0 of 5 ratified';
        }
        if ('any' in o) {
            const ex = o.examples as string[];
            return o.any ? `Yes. ${ex.join('; ')}` : 'No';
        }
    }
    return String(v);
}

/** Turn a kebab enum value into a readable phrase. */
function humaniseEnum(s: string): string {
    if (!s.includes('-')) return s;
    const words = s.split('-');
    return words[0].charAt(0).toUpperCase() + words[0].slice(1) + ' ' + words.slice(1).join(' ');
}
