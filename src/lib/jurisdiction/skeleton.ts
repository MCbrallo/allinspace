/**
 * Skeleton-tier profile builder.
 *
 * A skeleton profile expands jurisdiction COVERAGE beyond the 58 fully
 * researched countries without fabricating venture-specific data. It
 * populates only the three jurisdiction-neutral pillars that come from
 * single canonical, official sources:
 *
 *   · governance.unTreaties        — UNOOSA treaty ratification status
 *   · ownership.oecdFdiIndex       — OECD FDI Regulatory Restrictiveness Index
 *   · tax.corporateTaxEffectivePct — statutory headline corporate tax rate
 *                                    (documented proxy; effective rate not modelled)
 *
 * EVERY other cell is an explicit gap. The coverage-aware scoring engine
 * therefore scores a skeleton on thin evidence and flags it provisional,
 * and reviewTier() reports 'skeleton' so the UI never implies it is fully
 * researched. Anything not in an official source is a gap, never invented.
 */

import type {
    JurisdictionProfile, UNTreatyStatus, SourceRef, Cell,
} from './schema';
import { cell, gap } from './schema';

export interface SkeletonInput {
    iso3: string;
    name: string;
    /** UN treaty ratification — from UNOOSA. Always present. */
    treaties: UNTreatyStatus;
    treatySource: SourceRef;
    /** Treaty-status period (YYYY). */
    treatyDate: string;
    /** OECD FDI Regulatory Restrictiveness Index (0 open — 1 closed). Omit if the index does not cover the country. */
    fdiIndex?: number;
    fdiSource?: SourceRef;
    fdiDate?: string;
    /** Statutory headline corporate tax rate, %. Omit if not officially sourced. */
    taxPct?: number;
    taxSource?: SourceRef;
    taxDate?: string;
    /** Artemis Accords signatory — a public, binary, well-documented fact. Omit to leave a gap. */
    artemis?: boolean;
    artemisSource?: SourceRef;
    artemisDate?: string;
}

const G = <T,>(what: string): Cell<T> =>
    gap<T>(`${what} — not researched for this skeleton-tier profile; see the coverage tier.`);

const FDI_NOTE =
    'OECD FDI Regulatory Restrictiveness Index, latest available year. 0 = fully open, 1 = closed.';
const TAX_NOTE =
    'Statutory headline corporate income tax rate used as a documented proxy; the effective rate is not separately modelled at skeleton tier.';

/** Build a structurally complete, honest skeleton profile. */
export function makeSkeleton(input: SkeletonInput): JurisdictionProfile {
    const { iso3, name } = input;

    const fdiCell: Cell<number> = input.fdiIndex != null && input.fdiSource
        ? cell(input.fdiIndex, 'high', input.fdiDate ?? input.treatyDate, input.fdiSource, FDI_NOTE)
        : G<number>('OECD FDI Restrictiveness Index (country not in the OECD dataset)');

    const taxCell: Cell<number> = input.taxPct != null && input.taxSource
        ? cell(input.taxPct, 'medium', input.taxDate ?? input.treatyDate, input.taxSource, TAX_NOTE)
        : G<number>('Corporate tax rate');

    const artemisCell: Cell<boolean> = input.artemis != null && input.artemisSource
        ? cell(input.artemis, 'high', input.artemisDate ?? input.treatyDate, input.artemisSource)
        : G<boolean>('Artemis Accords signatory status');

    return {
        iso3,
        name,
        licensing: {
            hasNationalLaw: G('National space law'),
            lawYear: G('Space law year'),
            regulator: G('Space regulator'),
            licenceTimelineMonths: G('Licence timeline'),
            licenceFees: G('Licence fees'),
            constellationAuthRequired: G('Constellation authorisation'),
            recentComparableLicences: G('Recent comparable licences'),
        },
        spectrum: {
            spectrumRegulator: G('Spectrum regulator'),
            parallelFiling: G('Parallel filing'),
            ituCoordinationMonths: G('ITU coordination time'),
            processingRoundsBlock: G('Processing-rounds block'),
            foreignSatMarketAccess: G('Foreign-satellite market access'),
        },
        liability: {
            operatorLiability: G('Operator liability'),
            insuranceRegime: G('Insurance regime'),
            stateCapAbove: G('State liability cap'),
            coveredOperatorExamples: G('Covered operators'),
        },
        ownership: {
            fullForeignOwnership: G('Foreign ownership rule'),
            spaceDualUseRestrictions: G('Dual-use restrictions'),
            localDirectorRequired: G('Local-director requirement'),
            oecdFdiIndex: fdiCell,
        },
        tax: {
            corporateTaxNominalPct: (input.taxPct != null && input.taxSource
                ? cell(input.taxPct, 'medium', input.taxDate ?? input.treatyDate, input.taxSource, TAX_NOTE)
                : G<number>('Nominal corporate tax')) as Cell<number>,
            corporateTaxEffectivePct: taxCell,
            rndIncentive: G('R&D incentive'),
            vatLaunchAndData: G('VAT treatment'),
            doubleTaxTreaties: G('Double-tax treaties'),
            spaceGrantProgrammes: G('Space grant programmes'),
        },
        capital: {
            spaceVcRaised24mEur: G('Space VC raised'),
            specialisedFunds: G('Specialised funds'),
            publicAnchorInvestor: G('Public anchor investor'),
            startupblinkComposite: G('Ecosystem composite'),
        },
        talent: {
            engineeringGraduatesAnnual: G('Engineering graduates'),
            spaceIndustryHeadcount: G('Space-industry headcount'),
            seniorEngineerCostEur: G('Senior-engineer cost'),
            clusters: G('Industry clusters'),
        },
        exportControl: {
            regime: G('Export-control regime'),
            exportApprovalMonths: G('Export approval time'),
            deemedExportProvisions: G('Deemed-export provisions'),
            secondarySanctionsRisk: G('Secondary-sanctions risk'),
            mtcr: G('MTCR status'),
            wassenaar: G('Wassenaar status'),
        },
        launchAccess: {
            launchSiteAccess: G('Launch-site access'),
            govProcurementProgramme: G('Government procurement'),
            anchorCustomerContracts: G('Anchor-customer contracts'),
        },
        governance: {
            unTreaties: cell(input.treaties, 'high', input.treatyDate, input.treatySource,
                'Ratification (or accession) of the five UN outer-space treaties per UNOOSA.'),
            artemisAccords: artemisCell,
            debrisMitigationRule: G('Debris-mitigation rule'),
        },
        revision: 'skeleton-2026-06',
        skeleton: true,
    };
}

/** Build many skeleton profiles from a verified data table. */
export function makeSkeletons(rows: SkeletonInput[]): JurisdictionProfile[] {
    return rows.map(makeSkeleton);
}
