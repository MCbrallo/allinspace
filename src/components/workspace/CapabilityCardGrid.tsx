'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
    IntelCard,
    DetailOverlay,
    FactCard,
    NoteCard,
} from './profile-viz';
import type { FactCardSource } from './profile-viz/FactCard';
import { countedLaunchSites } from '@/lib/launchSites';
import { useWorkspace, type SpotlightStation } from './workspaceStore';

/**
 * Capability tab · v4 card grid (restored).
 *
 * 4 IntelCards on a 2×2 grid · each card shows ONE essential metric.
 * Layout matches IndustryCardGrid and EconomyCardGrid so all five
 * tabs read as the same product. Clicking any card opens a
 * DetailOverlay with the full context · except Sovereign launch,
 * which triggers InfraExplorer (closes modal, paints the globe,
 * mounts the side panel) because that's genuinely spatial.
 *
 *   row 1 · Capability tier │ Sovereign launch
 *   row 2 · Treaty status   │ People
 *
 * National agency, strategy, mission lines and flagship programmes
 * all surface in the Capability-tier drill-down · they're context
 * for the tier rather than independent hero metrics.
 *
 * Card interior anatomy is identical for every card (the IntelCard
 * primitive enforces it): eyebrow → value (+ unit) → optional tier
 * dots → caption → gold "→ View detail" hint.
 *
 * Drill-down bodies live at the bottom of this file. They share the
 * 12-col grid vocabulary (pv-rows / pv-row / FactCard / NoteCard /
 * pv-bulletlist / pv-agencybar-list) so they feel like one product.
 */

const CAPABILITY_TIER_MAP: Record<string, { tier: number; label: string; caption: string }> = {
    tier1_leading:    { tier: 1, label: 'Leading',   caption: 'Leading independent space power · full launch + crewed + deep-space capability' },
    tier2_advanced:   { tier: 2, label: 'Advanced',  caption: 'Advanced national capability across multiple domains' },
    tier3_emerging:   { tier: 3, label: 'Emerging',  caption: 'Emerging programme with growing operational footprint' },
    tier4_user:       { tier: 4, label: 'User',      caption: 'Space user · relies on partners for launch and major missions' },
    tier4_nascent:    { tier: 4, label: 'Nascent',   caption: 'Nascent national programme · initial satellites or partnerships' },
    tier5_minimal:    { tier: 5, label: 'Minimal',   caption: 'Minimal or no national space activity on record' },
    tier5_no_agency:  { tier: 5, label: 'No agency', caption: 'No national space agency on record' },
};

const TREATY_STATUS_DISPLAY: Record<string, { value: string; tone: 'pos' | 'mid' | 'neg' }> = {
    ratified:    { value: 'Ratified',    tone: 'pos' },
    signed_only: { value: 'Signed only', tone: 'mid' },
    no:          { value: 'Not party',   tone: 'neg' },
};
const STATUS_COLOR: Record<'pos' | 'mid' | 'neg', string> = {
    pos: '#1E7A43',
    mid: '#C19A35',
    neg: '#9F3F22',
};

const AGENCY_PALETTE: Record<string, string> = {
    NASA:      '#1F3A6B',
    ESA:       '#1B5E3F',
    Roscosmos: '#7A1A18',
    JAXA:      '#C19A35',
    CSA:       '#C2502E',
    CNSA:      '#9F3F22',
    ISRO:      '#7C5CE6',
    KARI:      '#A86CD9',
    default:   '#7C5CE6',
};

type CardKind = 'tier' | 'treaty' | 'people';

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface CapabilityCardGridProps {
    d: any;
    iso3: string;
    name: string;
    enrich: Array<{ title: string; description: string }>;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function CapabilityCardGrid({ d, iso3, name, enrich }: CapabilityCardGridProps) {
    const [openCard, setOpenCard] = useState<CardKind | null>(null);
    const { setInfraExplorer, setSpotlight } = useWorkspace();

    /* ── Capability tier ───────────────────────────────────────── */
    const tierKey = d.space_capability?.capability_tier as string | undefined;
    const tierInfo = tierKey ? CAPABILITY_TIER_MAP[tierKey] : undefined;

    /* ── National agency ───────────────────────────────────────── */
    const agencyName  = d.space_capability?.agency_name as string | undefined;
    const agencyEst   = d.space_capability?.agency_established as number | string | undefined;
    const strategy    = d.national_strategy?.summary_one_line as string | undefined;
    const missions: string[] = d.space_capability?.key_missions ?? [];

    /* ── Sovereign launch ──────────────────────────────────────── */
    const sovereign = d.launch_centres?.sovereign_launch_capable as boolean | undefined;
    /* Only entries that are actually launch sites. The array also holds
     * facilities recorded for completeness that have never hosted a launch,
     * and sites a country uses without holding, so counting its raw length
     * credited China with a tracking station in Yunnan and Russia with a
     * cosmodrome in Kazakhstan. */
    const launchCentres = countedLaunchSites(d.launch_centres?.centres);
    const launchPins: SpotlightStation[] = launchCentres
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((c: any) => typeof c.latitude === 'number' && typeof c.longitude === 'number')
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((c: any) => ({
            name: c.name ?? 'Launch centre',
            operator: c.operator ?? 'Operator not published',
            lat: c.latitude,
            lng: c.longitude,
            location: c.location,
            sourceLabel: c.source?.label,
            sourceUrl: c.source?.url,
            kindHint: 'launch' as const,
        }));
    const enterLaunchExplorer = () => {
        if (launchPins.length === 0) return;
        setSpotlight({
            label: `${name} · ${launchPins.length} launch centre${launchPins.length === 1 ? '' : 's'}`,
            sats: [], orbits: [], stations: launchPins,
            sourceIso3: iso3, kind: 'stations',
        });
        setInfraExplorer({
            iso3, countryName: name, kind: 'launch',
            returnTab: 'Capability', returnSubTab: 'Overview',
        });
    };

    /* ── Treaty status ─────────────────────────────────────────────
     * Each treaty carries the full name, a coloured status badge,
     * the canonical year + a one-line scope caption, and a link to
     * the official registry. Restored from the original LegalLayoutV2
     * spec · the 4×2 FactCard grid reads as a structured table. */
    const lf = d.legal_framework ?? {};
    const ut = lf.un_treaties ?? {};
    const treaties: Array<{
        eyebrow: string;
        status: { value: string; tone: 'pos' | 'mid' | 'neg' };
        caption: string;
        source: { label: string; url: string };
    }> = [
        {
            eyebrow: 'Outer Space Treaty',
            status: TREATY_STATUS_DISPLAY[ut.outer_space_1967 ?? 'no'] ?? TREATY_STATUS_DISPLAY.no,
            caption: '1967 · the constitution of space law',
            source: { label: 'UNOOSA Treaty DB', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/outerspacetreaty.html' },
        },
        {
            eyebrow: 'Rescue Agreement',
            status: TREATY_STATUS_DISPLAY[ut.rescue_1968 ?? 'no'] ?? TREATY_STATUS_DISPLAY.no,
            caption: '1968 · assistance to astronauts in distress',
            source: { label: 'UNOOSA Treaty DB', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/rescueagreement.html' },
        },
        {
            eyebrow: 'Liability Convention',
            status: TREATY_STATUS_DISPLAY[ut.liability_1972 ?? 'no'] ?? TREATY_STATUS_DISPLAY.no,
            caption: '1972 · damage from space objects',
            source: { label: 'UNOOSA Treaty DB', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/liability-convention.html' },
        },
        {
            eyebrow: 'Registration Convention',
            status: TREATY_STATUS_DISPLAY[ut.registration_1975 ?? 'no'] ?? TREATY_STATUS_DISPLAY.no,
            caption: '1975 · registration of objects launched into space',
            source: { label: 'UNOOSA Treaty DB', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/registration-convention.html' },
        },
        {
            eyebrow: 'Moon Agreement',
            status: TREATY_STATUS_DISPLAY[ut.moon_1979 ?? 'no'] ?? TREATY_STATUS_DISPLAY.no,
            caption: '1979 · activities on celestial bodies · rarely ratified',
            source: { label: 'UNOOSA Treaty DB', url: 'https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/moon-agreement.html' },
        },
        {
            eyebrow: 'Artemis Accords',
            status: {
                value: lf.artemis_accords?.member
                    ? (lf.artemis_accords.signed_date ?? 'Signed')
                    : 'Not signed',
                tone: lf.artemis_accords?.member ? 'pos' : 'neg',
            },
            caption: 'US-led framework for cooperative exploration',
            source: { label: 'NASA Artemis Accords', url: 'https://www.nasa.gov/specials/artemis-accords/' },
        },
        {
            eyebrow: 'MTCR',
            status: {
                value: lf.mtcr?.member
                    ? `Joined ${lf.mtcr.joined_year ?? ''}`.trim()
                    : 'Not a member',
                tone: lf.mtcr?.member ? 'pos' : 'neg',
            },
            caption: 'Missile Technology Control Regime',
            source: { label: 'MTCR partners', url: 'https://www.mtcr.info/en/partners' },
        },
        {
            eyebrow: 'HCOC',
            status: {
                value: lf.hcoc?.member
                    ? `Subscribed ${lf.hcoc.subscribed_date ?? ''}`.trim()
                    : 'Not a subscriber',
                tone: lf.hcoc?.member ? 'pos' : 'neg',
            },
            caption: 'Hague Code of Conduct · ballistic missile proliferation',
            source: { label: 'HCOC subscribing states', url: 'https://www.hcoc.at/subscribing-states/list-of-hcoc-subscribing-states.html' },
        },
    ];
    const treatyPos = treaties.filter(t => t.status.tone === 'pos').length;
    const legalNote = lf.note as string | undefined;

    /* ── People · only astronauts surface in the overlay; the
     * notable_scientists field is no longer rendered here (the
     * histogram + agency split tells the crewed-history story). */
    const astronauts: Array<{ name: string; first_flight_year?: number; agency: string; missions?: string[] }> = d.people?.astronauts ?? [];
    /* A listed mission is the signal that someone has been to space · the same
     * rule the Ask table uses, so the two surfaces cannot disagree. */
    const flownCount = astronauts.filter(a => !!a.missions?.length).length;
    const agencyTally: Record<string, number> = {};
    for (const a of astronauts) {
        const k = (a.agency ?? 'Unknown').trim();
        agencyTally[k] = (agencyTally[k] ?? 0) + 1;
    }
    const agencyRowsAll = Object.entries(agencyTally)
        .sort((a, b) => b[1] - a[1])
        .map(([agency, count]) => ({ agency, count, color: AGENCY_PALETTE[agency] ?? AGENCY_PALETTE.default }));

    return (
        <>
            <motion.div
                className="pv-cardgrid pv-cardgrid-2x2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.28 }}
            >
                {/* 1 · Capability tier ─────────────────────────────── */}
                <IntelCard
                    accent="gold"
                    eyebrow="Capability tier"
                    value={tierInfo ? `Tier ${tierInfo.tier}` : '—'}
                    unit={tierInfo ? `· ${tierInfo.label}` : undefined}
                    tier={tierInfo?.tier}
                    tierMax={5}
                    caption={tierInfo
                        ? `${agencyName ?? 'No agency'}${agencyEst ? ` · est. ${agencyEst}` : ''} · ${missions.length} mission line${missions.length === 1 ? '' : 's'}`
                        : 'Capability not classified for this country'}
                    disabled={!tierInfo}
                    onClick={() => setOpenCard('tier')}
                />

                {/* 2 · Sovereign launch ────────────────────────────── */}
                <IntelCard
                    accent="amber"
                    eyebrow="Sovereign launch"
                    value={sovereign === true ? 'Yes' : sovereign === false ? 'No' : '—'}
                    unit={sovereign === true ? `· ${launchCentres.length} centre${launchCentres.length === 1 ? '' : 's'}` : undefined}
                    caption={sovereign === true
                        ? 'Domestic orbital launch capability confirmed'
                        : sovereign === false
                            ? 'Depends on foreign launchers for orbital access'
                            : 'Launch capability not on record'}
                    disabled={launchPins.length === 0}
                    hint={launchPins.length > 0 ? '→ Open on globe' : '→ No coordinates'}
                    onClick={enterLaunchExplorer}
                />

                {/* 3 · Treaty status ───────────────────────────────── */}
                <IntelCard
                    accent="sky"
                    eyebrow="Treaty status"
                    value={treatyPos}
                    unit={`of ${treaties.length} signed / ratified`}
                    caption="UN treaties · Artemis Accords · MTCR · HCOC"
                    onClick={() => setOpenCard('treaty')}
                />

                {/* 4 · People · astronauts ─────────────────────────── */}
                <IntelCard
                    accent="rose"
                    eyebrow="People"
                    /* The count is people who have FLOWN. The roster also holds
                     * those selected and not yet flown, and adding the two
                     * together is what made this card read 11 for France while
                     * Ask, which separates them, said 10. */
                    value={flownCount || '—'}
                    unit={flownCount === 1 ? 'astronaut' : 'astronauts'}
                    caption={flownCount > 0
                        ? `${agencyRowsAll.length} launching agenc${agencyRowsAll.length === 1 ? 'y' : 'ies'}`
                        : astronauts.length > 0
                            ? `${astronauts.length} selected, none flown yet`
                            : 'No astronauts on record'}
                    disabled={astronauts.length === 0}
                    onClick={() => setOpenCard('people')}
                />
            </motion.div>

            {/* ── Drill-down overlays ───────────────────────────────── */}

            {openCard === 'tier' && tierInfo && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Capability · classification & programme"
                    title={`Tier ${tierInfo.tier} of 5 · ${tierInfo.label}`}
                    width="xwide"
                    onClose={() => setOpenCard(null)}
                >
                    <TierDetail
                        tierKey={tierKey!}
                        tierInfo={tierInfo}
                        agencyName={agencyName}
                        agencyEst={agencyEst}
                        agencySource={d.space_capability?.agency_source ?? d.space_capability?.source}
                        agencyNote={d.space_capability?.space_agency_note}
                        agencyStatus={d.space_capability?.agency_status}
                        agencyAbolished={d.space_capability?.agency_abolished_year}
                        strategy={strategy}
                        missions={missions}
                        enrich={enrich}
                    />
                </DetailOverlay>
            )}

            {openCard === 'treaty' && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Capability · legal framework"
                    title="Treaty memberships · UN + multilateral"
                    width="wide"
                    onClose={() => setOpenCard(null)}
                    source="UNOOSA Treaty DB · NASA Artemis Accords · MTCR · HCOC"
                >
                    <TreatyDetail treaties={treaties} note={legalNote} />
                </DetailOverlay>
            )}

            {openCard === 'people' && astronauts.length > 0 && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Capability · people"
                    title={`Astronauts · ${astronauts.length}`}
                    width="xwide"
                    onClose={() => setOpenCard(null)}
                >
                    <PeopleDetail
                        astronauts={astronauts}
                        agencyRows={agencyRowsAll}
                    />
                </DetailOverlay>
            )}
        </>
    );
}

/* ──────────────────────────────────────────────────────────────────
   Drill-down body components
   ────────────────────────────────────────────────────────────────── */

/* Parse a mission line string into a name + caption. Mission lines
 * in the dossier come as "Apollo (crewed lunar landing)" · we extract
 * the parenthetical so each FactCard reads value-then-caption. When
 * there's no parenthesis, we fall back to a generic context line. */
function parseMission(raw: string): { name: string; caption: string } {
    const m = raw.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    if (m) return { name: m[1].trim(), caption: m[2].trim() };
    return { name: raw, caption: 'Active national mission line' };
}

const TIER_BADGE_COLOR = '#B8862D'; /* gold · matches the Capability IntelCard accent */

function TierDetail({
    tierKey, tierInfo, agencyName, agencyEst, agencySource, agencyNote,
    agencyStatus, agencyAbolished, strategy, missions, enrich,
}: {
    tierKey: string;
    tierInfo: { tier: number; label: string; caption: string };
    agencyName?: string;
    agencyEst?: number | string;
    /** The record's own citation. Both agency cards used to hardcode a link
     *  to the UNOOSA Worldwide Space Agencies directory on every country.
     *  That directory lists 42 countries, so on the other 166 the panel
     *  offered a source that does not mention the body it sits beside. */
    agencySource?: { publisher?: string; title?: string; url?: string; label?: string };
    /** Written by the research passes and, until now, rendered nowhere.
     *  Qatar's note saying it has no space agency at all had been invisible
     *  since the day it was written.
     *
     *  Only space_agency_note belongs here. space_law_note is a general
     *  legal-framework line carried by all 208 records, so falling back to
     *  it would put "Ratified all five UN treaties" under a heading that
     *  promises a correction. */
    agencyNote?: string;
    agencyStatus?: string;
    agencyAbolished?: number;
    strategy?: string;
    missions: string[];
    enrich: Array<{ title: string; description: string }>;
}) {
    const srcLabel = agencySource?.publisher ?? agencySource?.label ?? agencySource?.title;
    const agencyCite: FactCardSource = agencySource?.url && srcLabel
        ? { label: srcLabel, url: agencySource.url }
        : srcLabel ?? 'Source not recorded';
    const currentYear = new Date().getFullYear();
    /* "Established" only makes sense if there's a real agency. The
     * dossier carries an `agency_established`
     * year on 15 countries that explicitly declare no agency · the
     * year looks like an audit-date artefact, not a fundación date.
     * We treat any of these as "no agency" and suppress the year. */
    const noAgencyPattern = /^\s*(no agency|no dedicated agency|no national space agency|no standalone agency|no formal space agency|no functional space|none\b)/i;
    const noAgency = tierKey === 'tier5_no_agency'
        || !agencyName
        || noAgencyPattern.test(agencyName);
    /* The dossier uses both `null` and `0` as "missing year" · treat
     * 0 (and other falsy non-numeric values) as missing. */
    const estNumeric = agencyEst != null && Number(agencyEst) > 0
        ? Number(agencyEst)
        : null;
    const yrsActive = (!noAgency && estNumeric != null) ? currentYear - estNumeric : null;

    /* Mission lines parsed only for the row 1 "Programme highlights"
     * caption · the per-mission row has been removed because the
     * dossier's `key_missions` array is editorially inconsistent
     * across countries (real missions for some, themed categories
     * for others, biographical entries or institutional facts for
     * others still · see audit). Surfacing them as individual
     * "Mission · N" cards would over-promise the data quality. */
    const parsedMissions = missions.map(m => parseMission(m));

    /* Row 2 · strategy + flagship programmes as NoteCards · prose
     * content in the boxless editorial row uses the NoteCard
     * primitive (eyebrow + body + source) instead of FactCard. */
    type Row2Item = { kind: 'strategy' | 'flagship'; eyebrow: string; body: string };
    const row2: Row2Item[] = [];
    if (strategy) {
        row2.push({ kind: 'strategy', eyebrow: 'National strategy', body: strategy });
    }
    enrich.slice(0, 2).forEach(e => {
        row2.push({ kind: 'flagship', eyebrow: e.title, body: e.description });
    });
    const row2Col: 4 | 6 | 12 =
        row2.length === 1 ? 12 :
        row2.length === 2 ? 6 :
        4;

    /* Row 1 card 4 caption · top entry names, comma-separated.
     * Caption clamps to 2 lines so longer portfolios truncate cleanly. */
    const topMissionNames = parsedMissions.slice(0, 4).map(m => m.name).join(' · ');

    /* Tight row paddings so row 1 + row 2 leave generous top/bottom
     * margin inside the overlay body. */
    const firstRowStyle = { padding: '0 0 12px' } as const;
    const lastRowStyle = { padding: '12px 0 0' } as const;

    return (
        <div className="pv-rows">
            {/* Row 1 · Identity ─────────────────────────────────────── */}
            <div className="pv-row" style={firstRowStyle}>
                <FactCard
                    col={3}
                    eyebrow="Tier · position"
                    value={badgeValue(`Tier ${tierInfo.tier}`, TIER_BADGE_COLOR)}
                    caption={`${tierInfo.label} · ${tierInfo.tier === 1 ? 'top rung of 5' : `rung ${tierInfo.tier} of 5`}`}
                    source="ALL IN SPACE capability ladder"
                />
                <FactCard
                    col={3}
                    eyebrow="National agency"
                    value={<span style={{ fontSize: 18 }}>{agencyName ?? '—'}</span>}
                    caption={agencyStatus === 'abolished'
                        ? `Abolished${agencyAbolished ? ` in ${agencyAbolished}` : ''} · no successor recorded`
                        : agencyName ? tierInfo.caption.split('·')[0].trim() : 'No national agency on record'}
                    source={agencyCite}
                />
                <FactCard
                    col={3}
                    eyebrow="Established"
                    value={noAgency ? '—' : (estNumeric ?? '—')}
                    caption={
                        noAgency
                            ? 'No agency established'
                            : yrsActive != null
                                ? `${yrsActive} years of activity`
                                : 'Year not on record'
                    }
                    source={agencyCite}
                />
                <FactCard
                    col={3}
                    eyebrow="Programme highlights"
                    value={missions.length}
                    unit={missions.length === 1 ? 'entry' : 'entries'}
                    caption={topMissionNames || 'Not on record'}
                    source="Dossier · per-country entries"
                />
            </div>

            {/* What the record gets wrong about itself, in its own words.
                These notes are where a correction lands when the platform
                published something untrue: an agency that never existed, a
                council abolished in 2022, an observatory filed as a space
                agency. They were written into the data by successive
                research passes and rendered by nothing, so the reader kept
                seeing the old claim with no caveat. */}
            {agencyNote && (
                <div className="pv-row">
                    <NoteCard
                        col={12}
                        eyebrow="What this record gets right and wrong"
                        body={agencyNote}
                        source={agencyCite}
                        accent="amber"
                    />
                </div>
            )}

            {/* Row 2 · Strategy + flagship programmes (prose) ──────── */}
            {row2.length > 0 && (
                <div className="pv-row" style={lastRowStyle}>
                    {row2.map((item, i) => (
                        <NoteCard
                            key={i}
                            col={row2Col}
                            eyebrow={item.eyebrow}
                            body={item.body}
                            source={item.kind === 'strategy' ? 'National space policy' : 'Country enrichment'}
                            accent={item.kind === 'strategy' ? 'violet' : 'gold'}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

/* Generic badge value · coloured square + label. Lifted out of the
 * original LegalLayoutV2 treaty cell so every Capability detail
 * overlay can share the same anatomy (eyebrow + colour-coded value
 * + caption + per-card source). */
function badgeValue(label: string, color: string) {
    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <span
                style={{
                    display: 'inline-block',
                    width: 10, height: 10, borderRadius: 2,
                    background: color,
                    flexShrink: 0,
                }}
                aria-hidden
            />
            <span style={{ fontSize: 18 }}>{label}</span>
        </span>
    );
}
function treatyCardValue(displayValue: string, tone: 'pos' | 'mid' | 'neg') {
    return badgeValue(displayValue, STATUS_COLOR[tone]);
}

function TreatyDetail({ treaties, note }: {
    treaties: Array<{
        eyebrow: string;
        status: { value: string; tone: 'pos' | 'mid' | 'neg' };
        caption: string;
        source: { label: string; url: string };
    }>;
    note?: string;
}) {
    /* Two rows of four · the grid reads as a structured table even
     * when the dossier is short on data. */
    const row1 = treaties.slice(0, 4);
    const row2 = treaties.slice(4, 8);
    return (
        <div className="pv-rows">
            <div className="pv-row">
                {row1.map(t => (
                    <FactCard
                        key={t.eyebrow}
                        col={3}
                        eyebrow={t.eyebrow}
                        value={treatyCardValue(t.status.value, t.status.tone)}
                        caption={t.caption}
                        source={t.source}
                    />
                ))}
            </div>
            <div className="pv-row">
                {row2.map(t => (
                    <FactCard
                        key={t.eyebrow}
                        col={3}
                        eyebrow={t.eyebrow}
                        value={treatyCardValue(t.status.value, t.status.tone)}
                        caption={t.caption}
                        source={t.source}
                    />
                ))}
            </div>
            {note && (
                <div className="pv-row">
                    <NoteCard
                        col={12}
                        eyebrow="Legal framework note"
                        body={note}
                        source="Dossier"
                        accent="amber"
                    />
                </div>
            )}
        </div>
    );
}

/* People · 2-row layout
 *   Row 1 · 4 FactCards (Astronauts, Crewed history, Agencies, Peak decade)
 *   Row 2 · Decade histogram BarChart (col=12)
 *
 * The histogram is computed from `first_flight_year` per astronaut ·
 * each country's curve tells its crewed-spaceflight story (USA's
 * Shuttle peak, China's recent ascent, single-bar minor programmes).
 * Pioneers and notable scientists were removed from the overlay ·
 * the headline focus is the crewed timeline.
 */
/**
 * Where an astronaut's name goes when the reader clicks it.
 *
 * The dossier carries names, not URLs, so this is a Wikipedia SEARCH rather
 * than a claimed article: it lands on the person when the article exists and
 * on a result list when it does not, and it never asserts a page that may not
 * be there. Same pattern the media panel uses for a newspaper with no URL.
 */
const wikiHref = (name: string) =>
    `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(name)}`;

function PeopleDetail({ astronauts, agencyRows }: {
    astronauts: Array<{ name: string; first_flight_year?: number; agency: string; missions?: string[] }>;
    agencyRows: Array<{ agency: string; count: number; color: string }>;
}) {
    /* Which decade the roster below is showing. Null means all of them. */
    const [pickedDecade, setPickedDecade] = useState<string | null>(null);

    /* ── Flown, and selected but not yet flown ──
     *
     * The roster mixes the two and the card counted them together, so France
     * read as 11 astronauts while Ask, which now separates them, said 10. The
     * eleventh is Sophie Adenot, selected in 2022 and assigned to a 2026
     * flight. Both facts are worth showing; presenting them as one number is
     * what was wrong. A listed mission is the signal, the same one the Ask
     * table uses, so the two surfaces cannot drift apart again. */
    const hasFlown = (a: { missions?: string[] }) => !!a.missions?.length;
    const flown = astronauts.filter(hasFlown);
    const selected = astronauts.filter(a => !hasFlown(a));
    /* Decade buckets · floor year to 10s, count astronauts per decade.
     * Fill in empty intermediate decades so the chart reads as a
     * continuous timeline rather than discrete points. */
    const buckets: Record<number, number> = {};
    const yearsKnown: number[] = [];
    /* Only people who have actually been to space have a first flight. */
    const byDecade: Record<string, Array<{ name: string; year: number; agency: string }>> = {};
    flown.forEach(a => {
        if (a.first_flight_year == null) return;
        const d = Math.floor(a.first_flight_year / 10) * 10;
        buckets[d] = (buckets[d] ?? 0) + 1;
        yearsKnown.push(a.first_flight_year);
        (byDecade[`${d}s`] ??= []).push({
            name: a.name, year: a.first_flight_year, agency: a.agency,
        });
    });
    for (const list of Object.values(byDecade)) list.sort((x, y) => x.year - y.year);
    const decades = Object.keys(buckets).map(Number);
    const chartData: Array<{ decade: string; count: number }> = [];
    if (decades.length > 0) {
        const minD = Math.min(...decades);
        const maxD = Math.max(...decades);
        for (let d = minD; d <= maxD; d += 10) {
            chartData.push({ decade: `${d}s`, count: buckets[d] ?? 0 });
        }
    }

    /* Derived metrics for row 1 */
    const firstYear = yearsKnown.length > 0 ? Math.min(...yearsKnown) : null;
    const currentYear = new Date().getFullYear();
    const yrsCrewed = firstYear != null ? currentYear - firstYear : null;
    const peakBucket = chartData.length > 0
        ? chartData.reduce((max, cur) => cur.count > max.count ? cur : max)
        : null;
    const agencyCaption = agencyRows.slice(0, 3).map(r => r.agency).join(' · ')
        + (agencyRows.length > 3 ? ` · +${agencyRows.length - 3}` : '');

    /* Tight row paddings · 2 rows of content with breathing room. */
    const firstRowStyle = { padding: '0 0 14px' } as const;
    const lastRowStyle  = { padding: '14px 0 0' } as const;

    return (
        <div className="pv-rows">
            {/* Row 1 · summary stats ───────────────────────────────── */}
            <div className="pv-row" style={firstRowStyle}>
                <FactCard
                    col={3}
                    eyebrow="Astronauts"
                    value={flown.length}
                    unit={flown.length === 1 ? 'person flown' : 'people flown'}
                    caption={selected.length
                        ? `${selected.length} more selected, not yet flown`
                        : `${yearsKnown.length} with first-flight year on record`}
                    source="Astronaut Encyclopedia · per-country dossier"
                />
                <FactCard
                    col={3}
                    eyebrow="Crewed history"
                    value={firstYear ?? '—'}
                    caption={yrsCrewed != null ? `${yrsCrewed} years since first flight` : 'Not on record'}
                    source="Astronaut Encyclopedia · per-country dossier"
                />
                <FactCard
                    col={3}
                    eyebrow="Launching agencies"
                    value={agencyRows.length}
                    unit={agencyRows.length === 1 ? 'agency' : 'agencies'}
                    caption={agencyCaption || 'No agency on record'}
                    source="Astronaut Encyclopedia · per-country dossier"
                />
                <FactCard
                    col={3}
                    eyebrow="Peak decade"
                    value={peakBucket?.decade ?? '—'}
                    unit={peakBucket ? `${peakBucket.count} flown` : undefined}
                    caption={peakBucket
                        ? `Most active 10-year window in the programme`
                        : 'Insufficient data'}
                    source="Derived · first-flight years"
                />
            </div>

            {/* Row 2 · decade histogram ────────────────────────────── */}
            {chartData.length > 0 && (
                <div className="pv-row" style={lastRowStyle}>
                    <div className="pv-c12" style={{ minWidth: 0 }}>
                        <p className="pv-bulletlist-title" style={{ marginBottom: 6 }}>
                            Astronauts by first-flight decade
                            <span style={{ color: 'var(--ink-faint)', marginLeft: 8, fontWeight: 500, fontSize: 10 }}>
                                · {yearsKnown.length} of {astronauts.length} dated
                            </span>
                        </p>
                        <div style={{ width: '100%', height: 110 }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData} margin={{ top: 6, right: 10, left: 0, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E6EC" />
                                    <XAxis
                                        dataKey="decade"
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 10, fill: '#6F7787' }}
                                    />
                                    <YAxis
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 10, fill: '#A9B0BC' }}
                                        width={28}
                                        allowDecimals={false}
                                    />
                                    <Tooltip
                                        cursor={{ fill: 'rgba(184, 134, 45, 0.08)' }}
                                        contentStyle={{
                                            background: '#FFFFFF',
                                            border: '1px solid #E3E6EC',
                                            borderRadius: 4,
                                            fontSize: 11,
                                            padding: '6px 10px',
                                        }}
                                        labelStyle={{ fontWeight: 700, color: '#0B111E' }}
                                        /* The names, not just the count. A bare
                                           "6 astronauts" made the reader ask the
                                           obvious follow-up and gave them nowhere
                                           to ask it. Capped so a Shuttle-era
                                           decade does not become a wall. */
                                        formatter={(v, _n, item) => {
                                            const n = Number(v);
                                            const key = String(item?.payload?.decade ?? '');
                                            const who = byDecade[key] ?? [];
                                            const shown = who.slice(0, 8).map(a => `${a.name} (${a.year})`);
                                            const rest = who.length - shown.length;
                                            return [
                                                `${n} astronaut${n === 1 ? '' : 's'}`
                                                + (shown.length ? ` · ${shown.join(', ')}` : '')
                                                + (rest > 0 ? `, and ${rest} more` : ''),
                                                '',
                                            ];
                                        }}
                                    />
                                    <Bar
                                        dataKey="count"
                                        fill="#B8862D"
                                        radius={[3, 3, 0, 0]}
                                        cursor="pointer"
                                        onClick={(d) => {
                                            /* Recharts types the bar payload loosely;
                                               the decade rides on the datum we supplied. */
                                            const key = (d as { payload?: { decade?: string } })?.payload?.decade;
                                            if (!key) return;
                                            setPickedDecade(prev => (prev === key ? null : key));
                                        }}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>

                        {/* ── The roster ──────────────────────────────
                            The chart says how many and when; this says who,
                            and gives each name somewhere to go. A tooltip
                            cannot hold a link, so the names live here and the
                            bars filter them. Clicking the same bar twice
                            clears the filter. */}
                        <div className="pv-astro-head">
                            <span>
                                {pickedDecade
                                    ? `First flew in the ${pickedDecade}`
                                    : 'Everyone on record'}
                            </span>
                            {pickedDecade && (
                                <button type="button" className="pv-astro-clear"
                                    onClick={() => setPickedDecade(null)}>
                                    Show all
                                </button>
                            )}
                        </div>
                        <ul className="pv-astro-list">
                            {(pickedDecade ? (byDecade[pickedDecade] ?? []) : flown
                                .filter(a => a.first_flight_year != null)
                                .map(a => ({ name: a.name, year: a.first_flight_year as number, agency: a.agency }))
                                .sort((x, y) => x.year - y.year)
                            ).map(a => (
                                <li key={`${a.name}-${a.year}`}>
                                    <a className="pv-astro-name" href={wikiHref(a.name)}
                                        target="_blank" rel="noopener noreferrer">
                                        {a.name}
                                    </a>
                                    <span className="pv-astro-meta">{a.year} · {a.agency}</span>
                                </li>
                            ))}
                            {/* Selected but not yet flown · shown, and never
                                mixed into the count above. */}
                            {!pickedDecade && selected.map(a => (
                                <li key={`sel-${a.name}`} data-selected>
                                    <a className="pv-astro-name" href={wikiHref(a.name)}
                                        target="_blank" rel="noopener noreferrer">
                                        {a.name}
                                    </a>
                                    <span className="pv-astro-meta">selected, not yet flown</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}

        </div>
    );
}
