/**
 * ALL IN SPACE — Space Jurisdiction Decision Tool
 * Case A: where to incorporate and base a commercial satellite operator.
 *
 * This file is the data contract. Every datum the tool uses is a `Cell`:
 * an auditable record carrying the value, its primary source, the date
 * the value is valid for, the last verification date, a confidence
 * rating and any caveats. A cell that cannot be verified is a `gap` with
 * a null value — it is never filled with an invented number to make the
 * ranking work. See docs/jurisdiction/METHODOLOGY.md.
 */

// ─── Traceability primitives ──────────────────────────────────────────

/**
 * 'gap' — a value that could not be verified and must never be invented.
 * 'not-applicable' — the datum structurally does not exist (e.g. licence
 * fees where there is no licensing regime). A verified finding, not a gap.
 */
export type Confidence = 'high' | 'medium' | 'low' | 'gap' | 'not-applicable';

export interface SourceRef {
    /** Human label, e.g. "FCC Part 25 — licensing timelines". */
    label: string;
    /** Direct URL to the primary source. */
    url: string;
}

/**
 * One auditable datum. When `confidence` is 'gap', `value` is null and
 * the UI renders the cell as an explicit, unfilled gap.
 */
export interface Cell<T> {
    value: T | null;
    source: SourceRef | null;
    /** The period the datum is valid for (YYYY or YYYY-MM) — not the access date. */
    dataDate: string | null;
    /** When this cell was last checked (YYYY-MM). */
    verified: string | null;
    confidence: Confidence;
    /** Caveats, atypical cases, warnings. */
    note?: string;
}

/**
 * Construct a populated cell.
 *
 * `verified` is NOT a separate independent re-verification date: it defaults
 * to the cell's own `dataDate`, so "verified" can never claim more currency
 * than the underlying datum. A uniform fabricated review month (the old
 * `'2026-05'` default) made every cell look freshly checked; that has been
 * removed. A caller that performs a genuine independent re-check on a later
 * date may pass an explicit `verified` to override the default. Any UI must
 * treat `verified === dataDate` as "as supplied, not independently re-verified".
 */
export function cell<T>(
    value: T, confidence: Exclude<Confidence, 'gap' | 'not-applicable'>,
    dataDate: string, source: SourceRef, note?: string, verified?: string,
): Cell<T> {
    return { value, source, dataDate, verified: verified ?? dataDate, confidence, note };
}

/**
 * Construct an explicit gap — value null, never fabricated. A gap has no
 * data and therefore no verification date (`verified` is null): the UI must
 * render it as an unfilled gap, never as a freshly checked cell.
 */
export function gap<T>(note: string): Cell<T> {
    return { value: null, source: null, dataDate: null, verified: null, confidence: 'gap', note };
}

/**
 * Construct a 'not-applicable' cell — the datum structurally does not exist
 * (e.g. a licence fee in a jurisdiction with no space licensing regime).
 * Distinct from a gap: a verified finding, not missing research. It carries
 * no data date and so no verification date.
 */
export function notApplicable<T>(note: string): Cell<T> {
    return { value: null, source: null, dataDate: null, verified: null, confidence: 'not-applicable', note };
}

/** Value shapes used inside cells. */
export interface NumRange { median: number; min: number; max: number; }
export interface LicenceFees { applicationEur: number; annualEur: number; }
export interface IncentiveProgramme { exists: boolean; detail: string; }
export interface TreatyCoverage { eu: boolean; us: boolean; uk: boolean; }
/** Ratification status of the five UN space treaties. */
export interface UNTreatyStatus {
    outerSpace: boolean;   // Outer Space Treaty 1967
    rescue: boolean;       // Rescue Agreement 1968
    liability: boolean;    // Liability Convention 1972
    registration: boolean; // Registration Convention 1975
    moon: boolean;         // Moon Agreement 1979
}
/** National space-debris mitigation regime. */
export type DebrisRule = 'binding' | 'guidelines' | 'none';
/** Membership status of an export-control regime. */
export type RegimeStatus = 'member' | 'adherent' | 'none';

// ─── The nine decision dimensions (Case A) ────────────────────────────

/** Dim 1 — national space licensing regime. */
export interface LicensingDim {
    hasNationalLaw: Cell<boolean>;
    lawYear: Cell<number>;
    regulator: Cell<string>;
    /** Realistic licence timeline in months — median plus the observed window. */
    licenceTimelineMonths: Cell<NumRange>;
    licenceFees: Cell<LicenceFees>;
    constellationAuthRequired: Cell<boolean>;
    /** Has the regulator actually licensed comparable operators in the last 3 years. */
    recentComparableLicences: Cell<{ any: boolean; examples: string[] }>;
    /**
     * For jurisdictions with no comprehensive national space law: the named
     * non-space frameworks that actually govern space activity (telecom,
     * spectrum, FDI, agency decrees). Absent where a space law exists.
     */
    applicableFrameworks?: Cell<string[]>;
}

/** Dim 2 — radio spectrum and orbital filing. */
export interface SpectrumDim {
    spectrumRegulator: Cell<string>;
    /** Can the spectrum filing run in parallel with the space licence. */
    parallelFiling: Cell<boolean>;
    ituCoordinationMonths: Cell<number>;
    /** Quotas or processing rounds that can block new applications. */
    processingRoundsBlock: Cell<boolean>;
    /** Market-access route for a satellite licensed in another jurisdiction. */
    foreignSatMarketAccess: Cell<string>;
}

/** How a jurisdiction sets the operator's third-party liability insurance. */
export type InsuranceRegime =
    | 'fixed-minimum'       // a flat statutory minimum amount
    | 'formula-per-mission' // computed per mission by a published formula
    | 'discretionary'       // set case by case, with no fixed amount or formula
    | 'none';               // no mandatory insurance

/** Dim 3 — liability and insurance. */
export interface LiabilityDim {
    operatorLiability: Cell<'limited' | 'unlimited'>;
    /** How the jurisdiction sets the mandatory insurance — see InsuranceRegime. */
    insuranceRegime: Cell<InsuranceRegime>;
    /** The flat figure in EUR, present only where insuranceRegime is 'fixed-minimum'. */
    fixedMinimumEur?: Cell<number>;
    /** A pointer to the regulator's formula, present where insuranceRegime is 'formula-per-mission'. */
    formulaReference?: SourceRef;
    /** Is there a state cap above which the State bears liability. */
    stateCapAbove: Cell<boolean>;
    coveredOperatorExamples: Cell<string[]>;
}

/** Dim 4 — foreign ownership and corporate structure. */
export interface OwnershipDim {
    fullForeignOwnership: Cell<'yes' | 'restricted' | 'no'>;
    spaceDualUseRestrictions: Cell<boolean>;
    localDirectorRequired: Cell<boolean>;
    /** OECD FDI Regulatory Restrictiveness Index (0 open — 1 closed). */
    oecdFdiIndex: Cell<number>;
}

/** Dim 5 — tax regime and incentives. */
export interface TaxDim {
    corporateTaxNominalPct: Cell<number>;
    corporateTaxEffectivePct: Cell<number>;
    rndIncentive: Cell<IncentiveProgramme>;
    vatLaunchAndData: Cell<string>;
    doubleTaxTreaties: Cell<TreatyCoverage>;
    spaceGrantProgrammes: Cell<string[]>;
}

/** Dim 6 — access to capital and ecosystem. */
export interface CapitalDim {
    spaceVcRaised24mEur: Cell<number>;
    specialisedFunds: Cell<number>;
    publicAnchorInvestor: Cell<boolean>;
    /** StartupBlink Global Startup Ecosystem Index composite total (the index does not publish subscores). */
    startupblinkComposite: Cell<number>;
}

/** Dim 7 — talent and industrial base. */
export interface TalentDim {
    /** Tertiary graduates in engineering per year (ISCED-F 07, all levels). */
    engineeringGraduatesAnnual: Cell<number>;
    spaceIndustryHeadcount: Cell<number>;
    seniorEngineerCostEur: Cell<number>;
    clusters: Cell<string[]>;
}

/** Dim 8 — export control and supply chain. */
export interface ExportControlDim {
    regime: Cell<string>;
    exportApprovalMonths: Cell<number>;
    deemedExportProvisions: Cell<boolean>;
    secondarySanctionsRisk: Cell<'low' | 'medium' | 'high'>;
    /** Missile Technology Control Regime status. */
    mtcr: Cell<RegimeStatus>;
    /** Wassenaar Arrangement participating-state status. */
    wassenaar: Cell<RegimeStatus>;
}

/** Domestic orbital launch availability — a scored category, prose in the note. */
export type LaunchSiteAccess =
    | 'domestic-operational'  // an operational domestic orbital launch site
    | 'domestic-developing'   // a domestic site licensed or under construction, not yet flying
    | 'none';                 // no domestic site; launches procured abroad

/** Dim 9 — launch access and anchor customers. */
export interface LaunchAccessDim {
    launchSiteAccess: Cell<LaunchSiteAccess>;
    govProcurementProgramme: Cell<IncentiveProgramme>;
    anchorCustomerContracts: Cell<string[]>;
}

/** Dim 10 — governance and international standing. */
export interface GovernanceDim {
    /** Ratification of the five UN space treaties. */
    unTreaties: Cell<UNTreatyStatus>;
    /** Signatory to the Artemis Accords. */
    artemisAccords: Cell<boolean>;
    /** National space-debris mitigation regime: binding, guidelines or none. */
    debrisMitigationRule: Cell<DebrisRule>;
}

// ─── Named expert review (honesty scaffold) ───────────────────────────

/**
 * A NAMED expert review of a jurisdiction profile. Optional and, today,
 * populated for NONE of the 58 countries: no qualified space-law reviewer
 * has yet signed off, and inventing a name would be fabrication, which the
 * project forbids. The type exists so a real reviewer can later be attributed
 * to two or three flagship jurisdictions and have the UI surface it
 * honestly. A profile with no `review` is "Researched · not yet
 * expert-reviewed" (the current default for all 58); see reviewTier().
 */
export interface ProfileReview {
    /** The reviewer's real name. Never a placeholder. */
    reviewer: string;
    /** Their role / firm, e.g. "Partner, space and satellite, Firm LLP". */
    role: string;
    /** When the review was signed (YYYY-MM). */
    date: string;
    /** Stated re-review cadence, e.g. "annual". Optional. */
    cadence?: string;
}

/** The honest coverage / review tier of a jurisdiction profile. */
export type ReviewTier = 'reviewed' | 'researched' | 'skeleton';

// ─── The country record ───────────────────────────────────────────────

export interface JurisdictionProfile {
    iso3: string;
    name: string;
    licensing: LicensingDim;
    spectrum: SpectrumDim;
    liability: LiabilityDim;
    ownership: OwnershipDim;
    tax: TaxDim;
    capital: CapitalDim;
    talent: TalentDim;
    exportControl: ExportControlDim;
    launchAccess: LaunchAccessDim;
    governance: GovernanceDim;
    /** Dataset version this record was last edited under. */
    revision: string;
    /**
     * A NAMED expert review, when one exists. Absent for all 58 current
     * profiles: none has yet been signed by a qualified space-law reviewer,
     * and the project never fabricates a name. See ProfileReview / reviewTier.
     */
    review?: ProfileReview;
    /**
     * Marks a thin coverage-tier profile: only the three jurisdiction-neutral,
     * officially-sourced pillars are populated (UN treaty status, OECD FDI
     * openness, corporate tax), with every venture-specific dimension an
     * explicit gap. Set by the skeleton builder; surfaced as the 'skeleton'
     * review tier so the UI never implies a skeleton is fully researched.
     */
    skeleton?: boolean;
}

/**
 * The honest coverage / review tier for a profile.
 *
 * - 'reviewed'   — a named expert review is attached (`review` present).
 * - 'researched' — the current 58: sourced, dated, confidence-rated, but
 *                  NOT yet signed by an external expert. The default.
 * - 'skeleton'   — a future thin profile (treaty + FDI + tax only). No 58
 *                  profile is a skeleton today; reserved so the tier ladder
 *                  is complete.
 *
 * A profile is only ever 'reviewed' when a real reviewer has signed; the
 * default is the honest 'researched', never an implied expert endorsement.
 */
export function reviewTier(p: JurisdictionProfile): ReviewTier {
    if (p.review) return 'reviewed';
    if (p.skeleton) return 'skeleton';
    return 'researched';
}

/** Human label + one-line meaning for each review tier, for the UI. */
export const REVIEW_TIER_INFO: Record<ReviewTier, { label: string; blurb: string }> = {
    reviewed: {
        label: 'Reviewed',
        blurb: 'Signed off by a named space-law reviewer.',
    },
    researched: {
        label: 'Researched · not yet expert-reviewed',
        blurb: 'Sourced, dated and confidence-rated against primary sources, but not yet signed by an external expert.',
    },
    skeleton: {
        label: 'Skeleton',
        blurb: 'Treaty status, FDI openness and effective tax only — the venture-specific dimensions are not yet researched.',
    },
};

// ─── Dimension metadata ───────────────────────────────────────────────

export type DimensionKey =
    | 'licensing' | 'spectrum' | 'liability' | 'ownership' | 'tax'
    | 'capital' | 'talent' | 'exportControl' | 'launchAccess' | 'governance';

export interface DimensionMeta {
    key: DimensionKey;
    label: string;
    blurb: string;
    /** Subfield keys that feed the dimension score (the rest are descriptive). */
    scoredMetrics: string[];
}

export const DIMENSIONS: DimensionMeta[] = [
    {
        key: 'licensing', label: 'Licensing regime',
        blurb: 'How fast, costly and proven the path to a space licence is.',
        scoredMetrics: ['licenceTimelineMonths', 'licenceFees', 'recentComparableLicences'],
    },
    {
        key: 'spectrum', label: 'Spectrum and filing',
        blurb: 'How workable the radio-frequency and orbital-filing route is.',
        scoredMetrics: ['parallelFiling', 'ituCoordinationMonths', 'processingRoundsBlock'],
    },
    {
        key: 'liability', label: 'Liability and insurance',
        blurb: 'The operator’s exposure and the cost of mandatory cover.',
        scoredMetrics: ['operatorLiability', 'insuranceRegime', 'stateCapAbove'],
    },
    {
        key: 'ownership', label: 'Foreign ownership',
        blurb: 'Whether a non-national founder can own and structure the company freely.',
        scoredMetrics: ['fullForeignOwnership', 'spaceDualUseRestrictions', 'oecdFdiIndex'],
    },
    {
        key: 'tax', label: 'Tax and incentives',
        blurb: 'The effective tax burden and the space-specific support on offer.',
        scoredMetrics: ['corporateTaxEffectivePct', 'rndIncentive', 'spaceGrantProgrammes'],
    },
    {
        key: 'capital', label: 'Capital and ecosystem',
        blurb: 'How much space capital is active and how deep the ecosystem is.',
        scoredMetrics: ['spaceVcRaised24mEur', 'specialisedFunds', 'startupblinkComposite'],
    },
    {
        key: 'talent', label: 'Talent and industry',
        blurb: 'The supply and cost of engineering talent.',
        scoredMetrics: ['engineeringGraduatesAnnual', 'spaceIndustryHeadcount', 'seniorEngineerCostEur'],
    },
    {
        key: 'exportControl', label: 'Export control',
        blurb: 'The friction the supply chain faces under export and sanctions regimes.',
        scoredMetrics: ['exportApprovalMonths', 'deemedExportProvisions'],
    },
    {
        key: 'launchAccess', label: 'Launch access and customers',
        blurb: 'Access to launch and to government anchor demand.',
        scoredMetrics: ['launchSiteAccess', 'govProcurementProgramme', 'anchorCustomerContracts'],
    },
    {
        key: 'governance', label: 'Governance and standing',
        blurb: 'International legal standing and space-governance posture.',
        scoredMetrics: ['unTreaties', 'debrisMitigationRule'],
    },
];

// ─── User-declared weights ────────────────────────────────────────────

/** The user's priorities — a 0 to 10 weight per dimension. The tool ranks for these. */
export type Weights = Record<DimensionKey, number>;

export interface WeightPreset {
    id: string;
    label: string;
    blurb: string;
    weights: Weights;
}

/** Quick-mode starting points. The user is always free to override every slider. */
export const WEIGHT_PRESETS: WeightPreset[] = [
    {
        id: 'speed', label: 'Speed to market',
        blurb: 'Optimised for the fastest, most proven route to operating.',
        weights: { licensing: 10, spectrum: 9, liability: 5, ownership: 6, tax: 4, capital: 6, talent: 5, exportControl: 7, launchAccess: 5, governance: 4 },
    },
    {
        id: 'cost', label: 'Cost optimised',
        blurb: 'Optimised for the lowest tax, insurance and operating burden.',
        weights: { licensing: 6, spectrum: 5, liability: 8, ownership: 6, tax: 10, capital: 7, talent: 8, exportControl: 5, launchAccess: 4, governance: 5 },
    },
    {
        id: 'certainty', label: 'Legal certainty and standing',
        blurb: 'Optimised for a mature, predictable, well-regarded regime.',
        weights: { licensing: 9, spectrum: 7, liability: 8, ownership: 7, tax: 5, capital: 6, talent: 6, exportControl: 8, launchAccess: 5, governance: 9 },
    },
];
