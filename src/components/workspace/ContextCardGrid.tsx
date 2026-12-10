'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { IntelCard, DetailOverlay, NoteCard } from './profile-viz';
import type { FactCardSource } from './profile-viz/FactCard';
import { DemographicsLayoutV2, SocietyMergedLayoutV2 } from './ProfileTabLayouts';
import { SummaryLayoutV2 } from './SummaryTabLayout';
import { jurisdictionFor, JURISDICTION_COUNTS } from '@/lib/jurisdiction';
import { useWorkspace } from './workspaceStore';
import { CoverageBadge } from '@/components/ui/CoverageBadge';
import { coverageLedger, COVERAGE_TOTAL } from '@/lib/coverage';
import type { KpiStats } from '@/lib/regionalStats';

/* Dossier coverage posture · the mean per-metric coverage across the ledger,
 * stated honestly so a dossier never implies the platform has full data on
 * every country. Computed once at module load from the static ledger. */
const COVERAGE_MEAN = (() => {
    const metrics = Object.values(coverageLedger().metrics);
    if (metrics.length === 0) return 0;
    const sum = metrics.reduce((a, m) => a + (m.coveredInDossier ?? m.covered) / (m.total || 1), 0);
    return Math.round((sum / metrics.length) * COVERAGE_TOTAL);
})();

/**
 * Context tab · v4 card grid.
 *
 * The societal / communication-environment / risk lens of the dossier.
 * Recovers everything the heterogeneous v3 stack rendered (briefing,
 * communication environment + media landscape, public trust, society &
 * demographics, risks & data gaps) and re-lays it as a 2×2 IntelCard
 * landing — the rich layouts move into DetailOverlays — with the
 * 60-second Briefing as a full-width editorial band above the grid (the
 * single allowed exception to the pure 2×2).
 *
 *   Briefing band (full width · SummaryLayoutV2)
 *   row 1 · Communication environment (violet) │ Public trust (amber)
 *   row 2 · Society & demographics (sky)        │ Risks & data gaps (rose)
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface ContextCardGridProps {
    d: any;
    iso3: string;
    name: string;
    region: string;
    expanded: boolean;
    kpi: KpiStats;
    reg: KpiStats;
    world: KpiStats;
    dem: any;
    pressScore?: number;
    onJumpTo: (tab: string, subTab: string) => void;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

type CardKind = 'comm' | 'trust' | 'society' | 'risks';

const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

const PRESS_TONE: Record<string, { word: string; color: string }> = {
    good:         { word: 'Good',         color: '#1E7A43' },
    satisfactory: { word: 'Satisfactory', color: '#C19A35' },
    problematic:  { word: 'Problematic',  color: '#C2502E' },
    difficult:    { word: 'Difficult',    color: '#9F3F22' },
    very_serious: { word: 'Very serious', color: '#7E2240' },
};
const TRUST_TONE: Record<string, string> = {
    high: '#1E7A43', moderate: '#C19A35', low: '#9F3F22', unknown: '#475467',
};

export function ContextCardGrid({
    d, iso3, name, region, expanded, kpi, reg, world, dem, pressScore, onJumpTo,
}: ContextCardGridProps) {
    const [openCard, setOpenCard] = useState<CardKind | null>(null);
    const { setActiveTool } = useWorkspace();
    const hasJurisdiction = !!jurisdictionFor(iso3);

    /* ── Communication environment ─────────────────────────────── */
    const ce = d.communication_environment;
    const ml = d.media_landscape;
    const pressTier = ce?.press_freedom_tier as string | undefined;
    const pressInfo = pressTier ? PRESS_TONE[pressTier] : undefined;
    const internetBand = ce?.internet_freedom ? titleCase(ce.internet_freedom) : undefined;
    const social = ml?.dominant_social_platform;
    const mobile = ml?.mobile_penetration_pct;
    const commAvail = !!ce || !!ml;

    /* ── Public trust ──────────────────────────────────────────── */
    const trust = d.trust;
    const instTrust = trust?.institutional_trust as string | undefined;
    const trustAvail = !!trust && instTrust !== undefined;

    /* ── Society & demographics ────────────────────────────────── */
    const medianAge = d.population?.median_age;
    const youth = d.population?.youth_share_pct;
    const literacy = kpi?.literacy;
    const urban = d.population?.urbanization_pct;
    const societyAvail = !!d.demographics || !!d.population;

    /* ── Risks & data gaps ─────────────────────────────────────── */
    const risks = d.risks;
    const keyRisks: string[] = risks?.key_risks ?? [];
    const gaps: string[] = risks?.data_gaps ?? [];
    const validation: string[] = risks?.local_validation_needed ?? [];
    const risksAvail = keyRisks.length > 0 || gaps.length > 0;

    return (
        <div className="ev-context">
            {/* ── Briefing band · 60-second read ────────────────── */}
            <div className="ev-briefing-band">
                <div className="ev-briefing-head">
                    <p className="ev-briefing-eyebrow">Briefing · 60-second read</p>
                    {/* Honesty primitive in the dossier · states the platform's
                        average per-metric coverage openly so a dossier never
                        implies full data on every country. Click → methodology. */}
                    <CoverageBadge
                        covered={COVERAGE_MEAN}
                        total={COVERAGE_TOTAL}
                        label="avg per metric"
                        size="sm"
                        confidence="medium"
                        tooltip={`Coverage varies by metric · on average about ${COVERAGE_MEAN} of ${COVERAGE_TOTAL} countries carry a real, sourced value per metric. Gaps are shown openly, never as zeros. Open methodology for the full per-metric breakdown.`}
                        onClick={() => window.open('/methodology', '_blank', 'noopener')}
                    />
                </div>
                <SummaryLayoutV2
                    d={d}
                    iso3={iso3}
                    name={name}
                    kpi={kpi}
                    reg={reg}
                    region={region}
                    onJumpTo={onJumpTo}
                />
            </div>

            {/* ── 2×2 IntelCard grid ────────────────────────────── */}
            <motion.div
                className="pv-cardgrid pv-cardgrid-2x2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.28 }}
            >
                {/* 1 · Communication environment ────────────────── */}
                <IntelCard
                    accent="violet"
                    eyebrow="Communication environment"
                    value={pressInfo
                        ? <span style={{ color: pressInfo.color }}>{pressInfo.word}</span>
                        : (commAvail ? 'On record' : '—')}
                    unit={ce?.press_freedom_score != null ? `· RSF ${ce.press_freedom_score}` : undefined}
                    caption={commAvail
                        ? [
                            internetBand ? `Internet ${internetBand}` : null,
                            social ? `${social}` : null,
                            mobile != null ? `${mobile}/100 mobile` : null,
                        ].filter(Boolean).join(' · ') || 'Press, internet and media landscape on record'
                        : 'No communication-environment data on record'}
                    disabled={!commAvail}
                    hint="→ Media & messaging"
                    onClick={() => setOpenCard('comm')}
                />

                {/* 2 · Public trust ─────────────────────────────── */}
                <IntelCard
                    accent="amber"
                    eyebrow="Public trust"
                    value={instTrust
                        ? <span style={{ color: TRUST_TONE[instTrust] ?? TRUST_TONE.unknown }}>{titleCase(instTrust)}</span>
                        : '—'}
                    unit={instTrust ? '· in institutions' : undefined}
                    caption={trustAvail
                        ? `Science ${titleCase(trust.science_trust ?? 'unknown')} · media ${titleCase(trust.media_trust ?? 'unknown')}`
                        : 'No trust survey data on record'}
                    disabled={!trustAvail}
                    hint="→ Trust & support"
                    onClick={() => setOpenCard('trust')}
                />

                {/* 3 · Society & demographics ─────────────────────
                    Headline is the SOURCED figure (urbanization · World Bank,
                    whose source explicitly covers it). median_age / youth are
                    NOT covered by that source, so they are shown as marked
                    estimates ("~ · est.") rather than as confident sourced
                    headline values · honesty over a false-authoritative number. */}
                <IntelCard
                    accent="sky"
                    eyebrow="Society & demographics"
                    value={urban != null ? urban : (medianAge != null ? `~${medianAge}` : '—')}
                    unit={urban != null ? '% urban' : (medianAge != null ? 'median age · est.' : undefined)}
                    caption={societyAvail
                        ? [
                            urban != null && medianAge != null ? `~${medianAge} median age (est.)` : null,
                            youth != null ? `~${youth}% under 25 (est.)` : null,
                            literacy != null ? `${+literacy.toFixed(0)}% literacy` : null,
                        ].filter(Boolean).join(' · ') || 'Population profile on record'
                        : 'No demographic profile on record'}
                    disabled={!societyAvail}
                    hint="→ Population profile"
                    onClick={() => setOpenCard('society')}
                />

                {/* 4 · Risks & data gaps ────────────────────────── */}
                <IntelCard
                    accent="rose"
                    eyebrow="Risks & data gaps"
                    value={risksAvail ? keyRisks.length : '—'}
                    unit={risksAvail ? `risk${keyRisks.length === 1 ? '' : 's'} flagged` : undefined}
                    caption={risksAvail
                        ? `${gaps.length} data gap${gaps.length === 1 ? '' : 's'} · ${validation.length} to confirm on the ground`
                        : 'No risks or data gaps logged for this country'}
                    disabled={!risksAvail}
                    hint="→ Read assessment"
                    onClick={() => setOpenCard('risks')}
                />

                {/* 5 · Jurisdiction readiness · a POINTER, not the tool. The
                    regulatory readiness profile is a separate decision tool
                    (its own weights, ten sourced dimensions and scoring); this
                    card just signals it exists and hands off, so the dossier
                    and the jurisdiction surfaces stay unmixed. */}
                {hasJurisdiction ? (
                    <IntelCard
                        accent="slate"
                        eyebrow="Jurisdiction readiness"
                        value="Regulatory profile"
                        caption="Ten sourced decision dimensions. Weight them and compare in the Jurisdiction tool."
                        hint="→ Open in the Jurisdiction tool"
                        onClick={() => setActiveTool('jurisdiction')}
                    />
                ) : (
                    <IntelCard
                        accent="slate"
                        eyebrow="Jurisdiction readiness"
                        value="—"
                        caption={`Not among the ${JURISDICTION_COUNTS.total} scored regulatory profiles.`}
                        disabled
                        onClick={() => {}}
                    />
                )}
            </motion.div>

            {/* ── Drill-down overlays ───────────────────────────── */}

            {openCard === 'comm' && commAvail && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Context · communication environment"
                    title="Media landscape & messaging"
                    width="wide"
                    onClose={() => setOpenCard(null)}
                >
                    <SocietyMergedLayoutV2 d={d} pressScore={pressScore} expanded={expanded} />
                </DetailOverlay>
            )}

            {openCard === 'trust' && trustAvail && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Context · public trust"
                    title="Trust & support for science"
                    width="medium"
                    onClose={() => setOpenCard(null)}
                    source={trust.survey_source
                        ? (trust.survey_source.url
                            ? { label: trust.survey_source.publisher ?? trust.survey_source.title ?? 'Survey source', url: trust.survey_source.url }
                            : (trust.survey_source.publisher ?? trust.survey_source.title))
                        : undefined}
                >
                    <TrustDetail d={d} />
                </DetailOverlay>
            )}

            {openCard === 'society' && societyAvail && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Context · society & demographics"
                    title="Population profile"
                    width="wide"
                    onClose={() => setOpenCard(null)}
                >
                    <DemographicsLayoutV2
                        d={d}
                        dem={dem}
                        expanded
                        kpi={kpi}
                        reg={reg}
                        world={world}
                        region={region}
                    />
                </DetailOverlay>
            )}

            {openCard === 'risks' && risksAvail && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Context · risk assessment"
                    title="Risks & data gaps"
                    width="medium"
                    onClose={() => setOpenCard(null)}
                >
                    <RisksDetail keyRisks={keyRisks} gaps={gaps} validation={validation} />
                </DetailOverlay>
            )}
        </div>
    );
}

/* ──────────────────────────────────────────────────────────────────
   Overlay bodies
   ────────────────────────────────────────────────────────────────── */

/* eslint-disable @typescript-eslint/no-explicit-any */
function TrustDetail({ d }: { d: any }) {
    const trust = d.trust ?? {};
    const support = d.space_support ?? {};
    const findings: string[] = trust.key_findings ?? [];

    /* Public support attribution · say what actually backs the line.
     *
     * This card was published with the flat label "Space-support survey"
     * on every country. For 63 records the tier is a structural proxy
     * and for 3 it records that no survey is possible, so on 66 dossiers
     * that label named a survey that does not exist. Eritrea's read "No
     * survey data is possible in Eritrea" directly above the words
     * Space-support survey, and Russia's note about Gagarin heritage was
     * attributed to the Eurobarometer and ESA/Harris, neither of which
     * samples Russia. The 54 records that do rest on a survey now name
     * the organisation that ran it instead of the generic label.
     *
     * Same remedy already applied to the trust ratings · the estimate
     * and the measurement are different claims and must not share a
     * caption. */
    const tier: string = support.evidence_tier ?? '';
    const supportSources: Array<{ publisher?: string; title?: string; url?: string }> =
        support.sources ?? [];
    const headline: string = support.survey_headline ?? '';
    /* Prefer the organisation the headline itself quotes · a record can
     * carry several inputs and only one of them produced the figure. */
    const quoted = supportSources.find(s => {
        const p = s?.publisher;
        if (!p) return false;
        const stem = p.split(/[/(]/)[0].trim();
        return stem.length > 3 && headline.toLowerCase().includes(stem.toLowerCase());
    });
    const surveyed = quoted ?? supportSources.find(s => s?.publisher);

    const supportIsMeasured =
        tier === 'direct_country_survey'
        || tier === 'macro_regional_survey'
        || tier === 'academic_comparable';

    const supportEyebrow = supportIsMeasured
        ? 'Space support'
        : tier === 'insufficient_evidence'
            ? 'Space support · no survey evidence'
            : 'Space support · structural estimate';

    const supportSrc: FactCardSource = supportIsMeasured && surveyed?.publisher
        ? (surveyed.url
            ? { label: surveyed.publisher + (tier === 'macro_regional_survey' ? ' · multi-country survey' : ''), url: surveyed.url }
            : surveyed.publisher)
        : tier === 'insufficient_evidence'
            ? 'No survey evidence available for this population'
            : 'ALL IN SPACE structural estimate · no space-specific survey for this country';

    /* Trust findings · the ratings beside them are our own reading on
     * the cited organisation's scale wherever trust_basis says so, and
     * calling the whole block "survey findings" asserted a measurement
     * we do not have. */
    const trustAssessed = trust.trust_basis === 'platform_assessment';
    const findingsEyebrow = trustAssessed ? 'Key findings' : 'Key survey findings';
    const findingsSrc: FactCardSource = trust.survey_source?.publisher
        ? (trustAssessed
            ? `ALL IN SPACE reading of ${trust.survey_source.publisher} data`
            : trust.survey_source.publisher)
        : 'Source not recorded';

    return (
        <div className="pv-rows">
            <div className="pv-row">
                <div className="pv-c4 ev-orbit-stat">
                    <p className="pv-fact-eyebrow" style={{ color: TRUST_TONE[trust.institutional_trust] }}>Institutions</p>
                    <p className="ev-orbit-stat-v">{titleCase(trust.institutional_trust ?? 'unknown')}</p>
                </div>
                <div className="pv-c4 ev-orbit-stat">
                    <p className="pv-fact-eyebrow" style={{ color: TRUST_TONE[trust.science_trust] }}>Science</p>
                    <p className="ev-orbit-stat-v">{titleCase(trust.science_trust ?? 'unknown')}</p>
                </div>
                <div className="pv-c4 ev-orbit-stat">
                    <p className="pv-fact-eyebrow" style={{ color: TRUST_TONE[trust.media_trust] }}>Media</p>
                    <p className="ev-orbit-stat-v">{titleCase(trust.media_trust ?? 'unknown')}</p>
                </div>
            </div>
            {/* These three ratings shipped with no attribution at all.
                Where trust_basis marks them as our own reading, saying so
                is the difference between an estimate and a measurement. */}
            {(trust.institutional_trust || trust.science_trust || trust.media_trust) && (
                <p className="pv-note-source" style={{ marginTop: '-0.35rem' }}>
                    {trustAssessed
                        ? (trust.survey_source?.publisher
                            ? `Ratings are an ALL IN SPACE assessment on the ${trust.survey_source.publisher} scale, not a survey figure for this population.`
                            : 'Ratings are an ALL IN SPACE assessment, not a survey figure for this population.')
                        : trust.survey_source?.publisher
                            ? `Ratings from ${trust.survey_source.publisher}.`
                            : 'Rating basis not recorded.'}
                </p>
            )}
            {findings.length > 0 && (
                <div className="pv-row">
                    <NoteCard
                        col={12}
                        eyebrow={findingsEyebrow}
                        body={findings.map(f => `• ${f}`).join('\n')}
                        source={findingsSrc}
                        accent="amber"
                    />
                </div>
            )}
            {(support.survey_headline || support.communication_implication) && (
                <div className="pv-row">
                    {support.survey_headline && (
                        <NoteCard col={6} eyebrow={supportEyebrow} body={support.survey_headline} source={supportSrc} accent="emerald" />
                    )}
                    {support.communication_implication && (
                        <NoteCard col={6} eyebrow="Communication implication" body={support.communication_implication} source="Analyst note" accent="violet" />
                    )}
                </div>
            )}
            {trust.implications_note && (
                <div className="pv-row">
                    <NoteCard col={12} eyebrow="What this means" body={trust.implications_note} source="Analyst note" accent="slate" />
                </div>
            )}
        </div>
    );
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function RisksDetail({ keyRisks, gaps, validation }: { keyRisks: string[]; gaps: string[]; validation: string[] }) {
    const block = (label: string, items: string[], color: string) => items.length > 0 && (
        <div className="ev-demo-note">
            <div className="ev-demo-note-l" style={{ color }}>{label}</div>
            <ul className="ev-demo-list">
                {items.map((r, i) => <li key={i}>{r}</li>)}
            </ul>
        </div>
    );
    return (
        <div className="ev-demo">
            {block('Key risks', keyRisks, '#7E2240')}
            {block('Data gaps', gaps, '#475467')}
            {block('To confirm on the ground', validation, '#8B4F1A')}
        </div>
    );
}
