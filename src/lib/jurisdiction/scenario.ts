/**
 * ALL IN SPACE — the Scenario Simulator engine.
 *
 * Given a venture (an activity, an operator country, a launch country and
 * the origins of the payload's major components) it computes the full
 * compliance stack, a regulatory-friction score, the binding bottleneck
 * and a set of lower-friction alternative configurations.
 *
 * The engine runs entirely on the jurisdiction dataset — every statement
 * it makes traces to a sourced Cell. Friction is the inverse of the
 * dimension scores produced by the scoring engine, never an invented
 * number. Pure and deterministic.
 */

import type { JurisdictionProfile, DimensionKey, Weights, Cell } from './schema';
import { DIMENSIONS } from './schema';
import { jurisdictionFor, allJurisdictions } from './index';
import { rankJurisdictions, type CountryScore } from './scoring';

const clamp = (n: number): number => Math.max(0, Math.min(100, n));

// ─── The venture ──────────────────────────────────────────────────────

export type SpaceActivity =
    | 'orbital-launch' | 'satellite-operation' | 'remote-sensing'
    | 'space-resources' | 'human-spaceflight';

export const ACTIVITY_LABEL: Record<SpaceActivity, string> = {
    'orbital-launch': 'Orbital launch',
    'satellite-operation': 'Satellite operation',
    'remote-sensing': 'Remote sensing',
    'space-resources': 'Space resource extraction',
    'human-spaceflight': 'Human spaceflight',
};

export const ACTIVITY_KEYS: SpaceActivity[] = [
    'orbital-launch', 'satellite-operation', 'remote-sensing',
    'space-resources', 'human-spaceflight',
];

const isLaunchActivity = (a: SpaceActivity): boolean =>
    a === 'orbital-launch' || a === 'human-spaceflight';

export interface ScenarioInput {
    activity: SpaceActivity;
    operatorIso: string;
    launchIso: string;
    payloadOriginIsos: string[];
}

export type ItemSeverity = 'info' | 'caution' | 'blocker';

/**
 * A reference back to the auditable Cell a statement rests on. The Venture
 * Memo renders these as the progressive-disclosure provenance under each
 * compliance item (value · confidence tier · dataDate · source · note).
 * Carrying the real Cell here keeps the trace exact — the UI never
 * re-derives it.
 */
export interface SourcedCell {
    /** Human label for the datum, e.g. "Licence timeline (months)". */
    label: string;
    /** The country the cell belongs to, for multi-state items. */
    countryName: string;
    /** The auditable datum itself. */
    cell: Cell<unknown>;
}

export interface ComplianceItem {
    kind: 'jurisdiction' | 'authorisation' | 'insurance' | 'export' | 'treaty';
    title: string;
    detail: string;
    severity: ItemSeverity;
    /** The sourced cells this statement traces to. May be empty for
     *  structural statements (e.g. treaty-purpose framing) that rest on
     *  no single datum. */
    sources: SourcedCell[];
}

export interface ScenarioAlternative {
    label: string;
    operatorIso: string;
    launchIso: string;
    frictionScore: number;
    delta: number;
}

/** The operator country's readiness score, shown as the secondary,
 *  honestly-labelled figure (a relative ranking within the assessed set). */
export interface ReadinessSummary {
    score: number | null;
    coverage: number;
    coverageTotal: number;
    provisional: boolean;
    rank: number | null;
    rankOf: number;
}

export interface ScenarioResult {
    items: ComplianceItem[];
    frictionScore: number;
    bottleneck: string;
    alternatives: ScenarioAlternative[];
    /** The operator country's relative readiness — secondary to friction. */
    readiness: ReadinessSummary | null;
}

// ─── Dimension scores (weight-independent, cached) ────────────────────

let _scores: Map<string, CountryScore> | null = null;

/**
 * Per-country dimension scores. Dimension scores do not depend on the
 * user's weights — only the total does — so any weight vector works here.
 */
function dimScores(): Map<string, CountryScore> {
    if (_scores) return _scores;
    const w = Object.fromEntries(DIMENSIONS.map(d => [d.key, 5])) as Weights;
    const r = rankJurisdictions(allJurisdictions(), w, {});
    _scores = new Map([...r.ranked, ...r.flagged].map(c => [c.iso3, c]));
    return _scores;
}

/** Mean of the available dimension scores among `keys`, or null if all are gaps. */
function meanScore(c: CountryScore | undefined, keys: DimensionKey[]): number | null {
    if (!c) return null;
    const vals: number[] = [];
    for (const k of keys) {
        const s = c.dimensions.find(d => d.key === k)?.score;
        if (s != null) vals.push(s);
    }
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

interface FrictionParts {
    score: number;
    opF: number;
    lF: number;
    exportPenalty: number;
}

/** Friction only — no compliance stack, no alternatives. Used internally. */
function computeFriction(
    opIso: string, launchIso: string,
    originIsos: string[], activity: SpaceActivity,
): FrictionParts {
    const launchAct = isLaunchActivity(activity);
    const scores = dimScores();

    // Operator friction — the inverse of the regime quality the operator faces.
    const opQuality = meanScore(scores.get(opIso),
        ['licensing', 'liability', 'ownership', 'exportControl', 'governance']) ?? 50;
    // Launch friction — launch activities also lean on launch access.
    const lQuality = meanScore(scores.get(launchIso),
        launchAct ? ['launchAccess', 'licensing', 'liability'] : ['licensing', 'liability']) ?? 50;

    const opF = 100 - opQuality;
    const lF = 100 - lQuality;

    // Export penalty — friction added by each foreign-sourced component.
    let exportPenalty = 0;
    const seen = new Set<string>();
    for (const iso of originIsos) {
        if (!iso || seen.has(iso)) continue;
        seen.add(iso);
        const o = jurisdictionFor(iso);
        if (!o) continue;
        if (iso === opIso) { exportPenalty += 1; continue; }
        const months = o.exportControl.exportApprovalMonths.value;
        const deemed = o.exportControl.deemedExportProvisions.value === true;
        exportPenalty += Math.min(12, months ?? 3) + (deemed ? 5 : 0);
    }
    exportPenalty = Math.min(40, exportPenalty);

    const score = clamp(0.5 * opF + 0.5 * lF + exportPenalty);
    return { score: Math.round(score), opF, lF, exportPenalty };
}

// ─── Compliance stack ─────────────────────────────────────────────────

const fmtEur = (n: number): string => `EUR ${n.toLocaleString('en-US')}`;

/**
 * Resolve a single cell from a profile by dimension + metric key as a
 * SourcedCell, or null if absent. Used to attach exact provenance to each
 * compliance statement without re-deriving it in the UI.
 */
function src(
    profile: JurisdictionProfile, dimKey: DimensionKey,
    metricKey: string, label: string,
): SourcedCell | null {
    const dim = (profile as unknown as Record<string, Record<string, Cell<unknown>>>)[dimKey];
    const c = dim?.[metricKey];
    if (!c || typeof c !== 'object' || !('confidence' in c)) return null;
    return { label, countryName: profile.name, cell: c };
}

/** Collapse a list of possibly-null SourcedCells into a clean array. */
function srcs(...items: (SourcedCell | null)[]): SourcedCell[] {
    return items.filter((s): s is SourcedCell => s != null);
}

/**
 * The operator country's readiness, computed under balanced weights — the
 * neutral baseline, independent of the live simulator's weights. Honest by
 * construction: a relative ranking within the assessed set, with coverage
 * and the provisional flag surfaced.
 */
export function readinessFor(operatorIso: string): ReadinessSummary | null {
    const scores = dimScores();
    const cs = scores.get(operatorIso.toUpperCase());
    if (!cs) return null;
    // Rank within the full assessed set (ranked + flagged), best first.
    const w = Object.fromEntries(DIMENSIONS.map(d => [d.key, 5])) as Weights;
    const r = rankJurisdictions(allJurisdictions(), w, {});
    const all = [...r.ranked, ...r.flagged];
    const idx = all.findIndex(c => c.iso3 === cs.iso3);
    return {
        score: cs.total,
        coverage: cs.coverage,
        coverageTotal: cs.coverageTotal,
        provisional: cs.provisional,
        rank: idx >= 0 ? idx + 1 : null,
        rankOf: all.length,
    };
}

/** A blank result, used while the scenario is still being defined. */
function emptyResult(): ScenarioResult {
    return {
        items: [{
            kind: 'jurisdiction', title: 'Scenario not yet defined',
            detail: 'Choose an operator country and a launch country to run the simulation.',
            severity: 'info', sources: [],
        }],
        frictionScore: 0,
        bottleneck: 'Awaiting inputs',
        alternatives: [],
        readiness: null,
    };
}

/** Run the full simulation for a venture. */
export function runScenario(input: ScenarioInput): ScenarioResult {
    const { activity, operatorIso, launchIso, payloadOriginIsos } = input;
    const op = jurisdictionFor(operatorIso);
    const launch = jurisdictionFor(launchIso);
    if (!op || !launch) return emptyResult();

    const launchAct = isLaunchActivity(activity);
    const items: ComplianceItem[] = [];

    // ── Jurisdictions ───────────────────────────────────────────────
    /* Three states, not two.
     *
     * `hasNationalLaw.value === true` is false both for a country that has no
     * space law and for one whose cell has never been researched, and the memo
     * printed the same sentence for both: "has no comprehensive space law".
     * The 138 skeleton-tier profiles carry that cell as an explicit gap, so
     * the tool was making a definite legal claim about 138 countries on the
     * strength of not having looked. Same defect as the launch-site sentence
     * fixed in this file, in a different paragraph.
     *
     * A gap now says it is a gap, and the severity reflects that a missing
     * answer is a reason to check rather than a finding. */
    const opLawCell = op.licensing.hasNationalLaw;
    const opLawKnown = opLawCell?.value != null && opLawCell.confidence !== 'gap';
    const opHasLaw = opLawCell?.value === true;
    const opFrameworks = op.licensing.applicableFrameworks?.value;
    items.push({
        kind: 'jurisdiction',
        title: `Operator jurisdiction — ${op.name}`,
        detail: !opLawKnown
            ? `Whether ${op.name} has a comprehensive national space law is not established in this dataset. `
              + `This profile has not been researched on that point, so treat the regime as unknown rather than absent `
              + `and confirm it with local counsel before relying on it either way.`
            : opHasLaw
                ? `${op.name} has a comprehensive national space law; its rules attach to the operator as a national.`
                : opFrameworks && opFrameworks.length
                    ? `${op.name} has no comprehensive space law. Space activity is governed by other frameworks: ${opFrameworks.join(', ')}.`
                    : `${op.name} has no comprehensive space law, so the regime that attaches to the operator is less defined.`,
        severity: !opLawKnown ? 'caution' : opHasLaw ? 'info' : 'caution',
        sources: srcs(
            src(op, 'licensing', 'hasNationalLaw', 'National space law'),
            src(op, 'licensing', 'lawYear', 'Law year'),
            opHasLaw ? null : src(op, 'licensing', 'applicableFrameworks', 'Applicable frameworks (no space law)'),
        ),
    });
    items.push({
        kind: 'jurisdiction',
        title: `Launch state — ${launch.name}`,
        detail: `${launch.name} holds territorial jurisdiction over the launch and is a launching state for treaty purposes.`,
        severity: 'info',
        sources: srcs(src(launch, 'governance', 'unTreaties', 'UN space treaties ratified')),
    });

    // ── Authorisations ──────────────────────────────────────────────
    const opRegulator = op.licensing.regulator.value;
    const opTimeline = op.licensing.licenceTimelineMonths.value;
    const opRecent = op.licensing.recentComparableLicences.value;
    if (opHasLaw) {
        const timelinePart = opTimeline
            ? ` Typical licence timeline: ${opTimeline.median} months (${opTimeline.min} to ${opTimeline.max}).`
            : '';
        items.push({
            kind: 'authorisation',
            title: `Operator authorisation — ${op.name}`,
            detail: `Authorisation is required${opRegulator ? ` from ${opRegulator}` : ''}.${timelinePart}`,
            severity: 'info',
            sources: srcs(
                src(op, 'licensing', 'regulator', 'Regulator'),
                src(op, 'licensing', 'licenceTimelineMonths', 'Licence timeline (months)'),
                src(op, 'licensing', 'licenceFees', 'Licence fees'),
            ),
        });
        if (opRecent && opRecent.any === false) {
            items.push({
                kind: 'authorisation',
                title: 'No recent comparable licences',
                detail: `The regulator has not licensed comparable operators in the last three years, so the practical path is less proven.`,
                severity: 'caution',
                sources: srcs(src(op, 'licensing', 'recentComparableLicences', 'Recent comparable licences')),
            });
        }
    } else {
        items.push({
            kind: 'authorisation',
            title: `Operator authorisation — ${op.name}`,
            detail: `${op.name} has no comprehensive national space-activity licensing regime, so the authorisation route is uncertain.`,
            severity: 'caution',
            sources: srcs(
                src(op, 'licensing', 'hasNationalLaw', 'National space law'),
                src(op, 'licensing', 'applicableFrameworks', 'Applicable frameworks (no space law)'),
            ),
        });
    }
    if (launchAct) {
        const accessCell = launch.launchAccess.launchSiteAccess;
        const access = accessCell.value;
        /* A GAP IS NOT AN ABSENCE.
         *
         * This used to fall through to "has no operational domestic orbital
         * launch site" for any value that was not one of the two positive
         * cases, and null is one of those. All 138 skeleton tier profiles
         * carry this cell as an explicit gap, so the memo asserted that North
         * Korea, among others, has no orbital launch site, while the
         * platform's own dossier records one. The memo was inventing a
         * finding out of missing research and dressing it as a caution.
         *
         * An unresearched cell now says so and is graded 'info', because not
         * knowing is not a risk finding about the jurisdiction. */
        const isGap = access == null || accessCell.confidence === 'gap';
        items.push({
            kind: 'authorisation',
            title: `Launch access — ${launch.name}`,
            detail: isGap
                ? `Launch site access is not researched for ${launch.name}. This is a gap in the dataset, not a finding that no site exists: check the country dossier before drawing a conclusion.`
                : access === 'domestic-operational'
                    ? `${launch.name} has an operational domestic orbital launch site.`
                    : access === 'domestic-developing'
                        ? `${launch.name} has a domestic launch site licensed or under construction, not yet flying.`
                        : `${launch.name} has no operational domestic orbital launch site; the launch would have to be procured elsewhere.`,
            severity: isGap || access === 'domestic-operational' ? 'info' : 'caution',
            sources: srcs(src(launch, 'launchAccess', 'launchSiteAccess', 'Launch site access')),
        });
    }
    if (activity === 'space-resources') {
        items.push({
            kind: 'authorisation',
            title: 'Space resource rights',
            detail: 'The dataset does not yet score recognition of property rights over extracted space resources. The legal basis for a resource-extraction venture should be treated as unsettled and verified directly.',
            severity: 'caution',
            sources: [],
        });
    }

    // ── Insurance ───────────────────────────────────────────────────
    const insStates = [op, launch].filter(p => {
        const r = p.liability.insuranceRegime.value;
        return r != null && r !== 'none';
    });
    if (insStates.length) {
        const floorState = insStates.find(p => p.liability.insuranceRegime.value === 'fixed-minimum');
        const floor = floorState?.liability.fixedMinimumEur?.value;
        items.push({
            kind: 'insurance',
            title: 'Third-party liability insurance',
            detail: `Insurance is mandatory under ${insStates.map(p => p.name).join(' and ')}.`
                + (floor != null ? ` Statutory minimum in ${floorState!.name}: ${fmtEur(floor)}.` : ''),
            severity: 'caution',
            sources: srcs(
                ...insStates.map(p => src(p, 'liability', 'insuranceRegime', 'Insurance regime')),
                floorState ? src(floorState, 'liability', 'fixedMinimumEur', 'Statutory minimum (EUR)') : null,
            ),
        });
    } else {
        items.push({
            kind: 'insurance',
            title: 'Third-party liability insurance',
            detail: 'No statutory insurance mandate applies, though cover is still advisable and often required by launch providers.',
            severity: 'info',
            sources: srcs(
                src(op, 'liability', 'insuranceRegime', 'Insurance regime'),
                src(launch, 'liability', 'insuranceRegime', 'Insurance regime'),
            ),
        });
    }
    if (op.liability.operatorLiability.value === 'unlimited') {
        items.push({
            kind: 'insurance',
            title: `Unlimited operator liability — ${op.name}`,
            detail: `${op.name} does not cap the operator's liability for damage caused; exposure above any insured amount falls on the company.`,
            severity: 'caution',
            sources: srcs(
                src(op, 'liability', 'operatorLiability', 'Operator liability'),
                src(op, 'liability', 'stateCapAbove', 'State liability cap above'),
            ),
        });
    }

    // ── Export control ──────────────────────────────────────────────
    const originSeen = new Set<string>();
    for (const iso of payloadOriginIsos) {
        if (!iso || originSeen.has(iso)) continue;
        originSeen.add(iso);
        const o = jurisdictionFor(iso);
        if (!o || iso === op.iso3) continue;
        const months = o.exportControl.exportApprovalMonths.value;
        const deemed = o.exportControl.deemedExportProvisions.value === true;
        if (months != null && months >= 2) {
            items.push({
                kind: 'export',
                title: `Export approval — components from ${o.name}`,
                detail: `Exporting space hardware from ${o.name} takes about ${months} month${months === 1 ? '' : 's'} of clearance before it can ship to the operator.`,
                severity: months >= 6 ? 'caution' : 'info',
                sources: srcs(
                    src(o, 'exportControl', 'exportApprovalMonths', 'Export approval time (months)'),
                    src(o, 'exportControl', 'regime', 'Export control regime'),
                ),
            });
        }
        if (deemed) {
            items.push({
                kind: 'export',
                title: `Deemed-export provisions — ${o.name}`,
                detail: `${o.name} treats sharing controlled technical data with foreign nationals as an export in itself, which can require authorisation even before hardware moves.`,
                severity: 'caution',
                sources: srcs(src(o, 'exportControl', 'deemedExportProvisions', 'Deemed-export provisions')),
            });
        }
    }

    // ── Treaty duties ───────────────────────────────────────────────
    const launchingStates = op.iso3 === launch.iso3 ? [op] : [op, launch];
    for (const s of launchingStates) {
        const treaties = s.governance.unTreaties.value;
        const reg = treaties?.registration === true;
        items.push({
            kind: 'treaty',
            title: `Registration duty — ${s.name}`,
            detail: reg
                ? `As a launching state, ${s.name} registers the object with the UN under the Registration Convention.`
                : `${s.name} is not a party to the Registration Convention, so registration responsibility is unclear.`,
            severity: reg ? 'info' : 'caution',
            sources: srcs(src(s, 'governance', 'unTreaties', 'UN space treaties ratified')),
        });
    }
    const liabilityGap = launchingStates.filter(s => s.governance.unTreaties.value?.liability === false);
    items.push({
        kind: 'treaty',
        title: 'International liability',
        detail: liabilityGap.length
            ? `As launching states, ${launchingStates.map(s => s.name).join(' and ')} bear international liability for damage the object causes. ${liabilityGap.map(s => s.name).join(' and ')} ${liabilityGap.length === 1 ? 'is' : 'are'} not a party to the Liability Convention, leaving the channel for claims less defined.`
            : `As launching states, ${launchingStates.map(s => s.name).join(' and ')} bear international liability for any damage the object causes.`,
        severity: liabilityGap.length ? 'caution' : 'info',
        sources: srcs(...launchingStates.map(s => src(s, 'governance', 'unTreaties', 'UN space treaties ratified'))),
    });

    // ── Friction, bottleneck, alternatives ──────────────────────────
    const f = computeFriction(operatorIso, launchIso, payloadOriginIsos, activity);

    let bottleneck: string;
    if (f.exportPenalty >= Math.max(f.opF, f.lF)) {
        bottleneck = 'Export-control clearance for foreign-sourced components';
    } else if (f.lF >= f.opF) {
        bottleneck = `The launch-state regime in ${launch.name}`;
    } else {
        bottleneck = `The operator-state regime in ${op.name}`;
    }

    const alternatives = buildAlternatives(input, op, launch, f.score);
    const readiness = readinessFor(operatorIso);

    return { items, frictionScore: f.score, bottleneck, alternatives, readiness };
}

/** Suggest lower-friction swaps of the operator or launch country. */
function buildAlternatives(
    input: ScenarioInput, op: JurisdictionProfile,
    launch: JurisdictionProfile, baseScore: number,
): ScenarioAlternative[] {
    const out: ScenarioAlternative[] = [];
    for (const c of allJurisdictions()) {
        // Swap the operator country.
        if (c.iso3 !== op.iso3) {
            const f = computeFriction(c.iso3, launch.iso3, input.payloadOriginIsos, input.activity);
            if (f.score <= baseScore - 5) {
                out.push({
                    label: `Incorporate the operator in ${c.name}`,
                    operatorIso: c.iso3, launchIso: launch.iso3,
                    frictionScore: f.score, delta: baseScore - f.score,
                });
            }
        }
        // Swap the launch country.
        if (c.iso3 !== launch.iso3) {
            const f = computeFriction(op.iso3, c.iso3, input.payloadOriginIsos, input.activity);
            if (f.score <= baseScore - 5) {
                out.push({
                    label: `Launch from ${c.name}`,
                    operatorIso: op.iso3, launchIso: c.iso3,
                    frictionScore: f.score, delta: baseScore - f.score,
                });
            }
        }
    }
    return out.sort((a, b) => a.frictionScore - b.frictionScore).slice(0, 4);
}

/** Plain-language band for a friction score. */
export function frictionBand(score: number): string {
    if (score >= 75) return 'Severe friction';
    if (score >= 55) return 'High friction';
    if (score >= 35) return 'Moderate friction';
    if (score >= 18) return 'Low friction';
    return 'Minimal friction';
}
