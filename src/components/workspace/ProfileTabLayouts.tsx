'use client';

import { motion } from 'framer-motion';
import {
    MetricTile,
    DonutTile,
    TierBadge,
    FactCard,
    ComparisonBar,
    NoteCard,
    STAGGER_CHILDREN,
    type DonutSegment,
} from './profile-viz';
import type { KpiStats } from '@/lib/regionalStats';
import type { ReachBearing } from '@/lib/mediaReach';
import ReachMeta from './ReachCell';
import './profile-viz/profile-viz.css';

/* ── NarrativeTile · editorial card used inside the compact panel's
   bento. The expanded modal uses a different path (`SideTile` + a
   single editorial paragraph) and does not consume this. */
function NarrativeTile({
    eyebrow, body, accent = 'sky', wide = false,
}: {
    eyebrow: string;
    body: string;
    accent?: 'sky' | 'amber' | 'emerald' | 'violet' | 'rose' | 'slate';
    wide?: boolean;
}) {
    return (
        <motion.div
            className={`pv-ntile pv-ntile-${accent}${wide ? ' pv-wide' : ''}`}
        >
            <p className="pv-ntile-eyebrow">{eyebrow}</p>
            <p className="pv-ntile-body">{body}</p>
        </motion.div>
    );
}

/* ── SideTile · compact metric tile used in the expanded modal's
   right rail. Label + value + optional sub line. No serif headlines
   here · the spread reserves serif for the lead column only. */
function SideTile({
    label, value, sub, source,
}: {
    label: string;
    value: string | number;
    sub?: string;
    source?: string;
}) {
    return (
        <div className="pv-side-tile" title={source}>
            <p className="pv-side-label">{label}</p>
            <p className="pv-side-value">{value}</p>
            {sub && <p className="pv-side-sub">{sub}</p>}
        </div>
    );
}

/**
 * Profile tab · v2 layouts.
 *
 * Two render paths per layout:
 *   · `expanded=false` (small floating panel) · the existing bento.
 *   · `expanded=true`  (CountryModal)         · 62/38 editorial spread
 *     with a key figure + editorial paragraph on the left and a
 *     stacked metric rail on the right. Modal-only so the small
 *     panel keeps the dense bento composition unchanged.
 */

/* Shared motion variants · cascades the children of each layout
 * with a small stagger so the tab transition reads as a single
 * "rise". The per-tile rise-in lives in the primitives, so this
 * is just the orchestration. */
const LAYOUT = {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { staggerChildren: STAGGER_CHILDREN } },
} as const;

/* ── Demographics ─────────────────────────────────────────────── */
export interface DemographicsLayoutData {
    population?: {
        total?: number;
        year?: number | string;
        urbanization_pct?: number;
        source?: { title?: string; publisher?: string; url?: string; year?: number | string };
    };
}
export interface DemographicsNotes {
    age_profile_note?: string;
    education_note?: string;
    connectivity_profile?: string;
    gender_context_note?: string;
    urban_rural_split?: string;
}

const formatPop = (n: number): string => {
    if (n >= 1e9) return `${(n / 1e9).toFixed(2)} B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)} M`;
    if (n >= 1e3) return `${Math.round(n / 1e3)} K`;
    return n.toLocaleString('en-US');
};

/* Strip leading sentences from a prose note when they merely restate
 * a KPI already shown in the header strip. Saves the user from
 * reading "Median age 26.3 years" twice in the same view. Each
 * pattern is anchored at the start of the text and matched up to
 * the first period · matching sentences are dropped in order. */
function stripLeadingSentences(text: string | undefined, ...patterns: RegExp[]): string {
    if (!text) return '';
    let out = text.trim();
    for (const pat of patterns) {
        const m = out.match(pat);
        if (m && m.index === 0) {
            out = out.slice(m[0].length).trim();
        }
    }
    return out;
}
/* Per-note de-duplication patterns. The trailing `\.\s*` swallows
 * the punctuation so the remaining prose still begins with a clean
 * capital letter. */
const STRIP_AGE     = [/^median age[^.]*\.\s*/i, /^under-?25[^.]*\.\s*/i];
const STRIP_URBAN   = [/^\d+(?:\.\d+)?\s*%\s+urban[^.]*\.\s*/i];
const STRIP_EDU     = [/^adult literacy[^.]*\.\s*/i, /^literacy[^.]*\.\s*/i];
const STRIP_CONNECT = [/^internet[^.]*\.\s*/i, /^mobile[^.]*\.\s*/i];
const STRIP_GENDER  = [/^mobile internet gender gap[^.]*\.\s*/i, /^gender gap[^.]*\.\s*/i];

export function DemographicsLayoutV2({
    d, dem, expanded = false, kpi, reg, world, region,
}: {
    d: DemographicsLayoutData;
    dem: DemographicsNotes;
    expanded?: boolean;
    /* Pre-computed KPI bundle for this country · passed in by
     * CountryDetail so the layout does not have to re-derive it. */
    kpi?: KpiStats;
    reg?: KpiStats;
    world?: KpiStats;
    region?: string;
}) {
    const pop = d.population?.total;
    const popYear = d.population?.year;
    const urban = d.population?.urbanization_pct;
    const rural = urban != null ? Math.max(0, 100 - urban) : null;
    const popSource = d.population?.source;

    const urbanSegments: DonutSegment[] = (urban != null && rural != null) ? [
        { label: 'Urban', pct: urban, color: '#7C5CE6' },
        { label: 'Rural', pct: rural, color: '#E1A03C' },
    ] : [];

    const srcStr = popSource
        ? `${popSource.publisher ?? popSource.title}${popSource.year ? ' · ' + popSource.year : ''}`
        : 'World Bank · World Development Indicators';

    /* ── Expanded · v3 design system · 12-col grid ────────────
       Row 1 · structured magnitudes that the header strip doesn't
       carry: Population (people count) and Urbanization (urban %).
       The five KPI tiles in the strip (median age, under 25,
       literacy, internet, gender gap) are not restated here.

       Rows 2-3 · qualitative categorised notes from the dossier
       prose, presented as NoteCards. Leading sentences that merely
       restate the strip KPIs are stripped via STRIP_* patterns so
       the prose adds context, not echo. */
    if (expanded) {
        /* Ordered list of available notes · drives the flow. Each
         * entry is a tuple (eyebrow / body / source / accent). The
         * layout strategy is consistent regardless of which notes
         * exist for a given country:
         *
         *   row 1 = POP fact + URB fact + first available note
         *   row N = remaining notes in pairs (col=6 each)
         *
         * Missing notes are simply skipped · we never render an
         * empty slot, and we always have at least the two facts on
         * row 1 as the country's structural anchor. */
        type Note = {
            eyebrow: string;
            body: string;
            source: string;
            accent: 'sky' | 'emerald' | 'amber' | 'violet' | 'rose';
        };
        const notesPool: Note[] = ([
            { eyebrow: 'Urban structure', body: stripLeadingSentences(dem.urban_rural_split, ...STRIP_URBAN), source: 'UN DESA',              accent: 'sky' as const },
            { eyebrow: 'Age profile',     body: stripLeadingSentences(dem.age_profile_note,  ...STRIP_AGE),   source: 'UN WPP 2024',         accent: 'emerald' as const },
            { eyebrow: 'Education',       body: stripLeadingSentences(dem.education_note,    ...STRIP_EDU),   source: 'UNESCO UIS',          accent: 'amber' as const },
            { eyebrow: 'Connectivity',    body: stripLeadingSentences(dem.connectivity_profile, ...STRIP_CONNECT), source: 'ITU / GSMA',     accent: 'violet' as const },
            { eyebrow: 'Gender context',  body: stripLeadingSentences(dem.gender_context_note, ...STRIP_GENDER),   source: 'World Bank / GSMA', accent: 'rose' as const },
        ] satisfies Note[]).filter(n => n.body && n.body.length > 0);

        const headNote = notesPool[0];
        const restNotes = notesPool.slice(1);
        /* Group the remaining notes into pairs · each pair fills one
         * row (col=6 each). If the count is odd, the last note sits
         * alone in its row · still col=6 so the cell width is the
         * same as in a paired row. */
        const noteRows: Note[][] = [];
        for (let i = 0; i < restNotes.length; i += 2) {
            noteRows.push(restNotes.slice(i, i + 2));
        }

        return (
            <motion.div className="pv-rows" {...LAYOUT}>
                {/* Row 1 · structural magnitudes + first available note */}
                <div className="pv-row">
                    {pop != null && (
                        <FactCard
                            col={3}
                            eyebrow={`Population${popYear ? ' · ' + popYear : ''}`}
                            value={formatPop(pop)}
                            caption="Total resident population"
                            source={srcStr}
                        />
                    )}
                    {urban != null && (
                        <FactCard
                            col={3}
                            eyebrow="Urbanization"
                            value={urban.toFixed(1)}
                            unit="%"
                            caption={`${(100 - urban).toFixed(1)}% rural`}
                            source={popSource?.publisher ?? 'World Bank WDI'}
                        />
                    )}
                    {headNote && (
                        <NoteCard
                            col={6}
                            eyebrow={headNote.eyebrow}
                            body={headNote.body}
                            source={headNote.source}
                            accent={headNote.accent}
                        />
                    )}
                </div>

                {/* Note rows · 1-2 notes per row, col=6 each */}
                {noteRows.map((row, ri) => (
                    <div key={ri} className="pv-row">
                        {row.map((n, ni) => (
                            <NoteCard
                                key={ni}
                                col={6}
                                eyebrow={n.eyebrow}
                                body={n.body}
                                source={n.source}
                                accent={n.accent}
                            />
                        ))}
                    </div>
                ))}
            </motion.div>
        );
    }

    /* ── Compact (small floating panel) · bento path ─────────── */
    return (
        <motion.div className="pv-bento" {...LAYOUT}>
            {pop != null && (
                <motion.div className="pv-hero">
                    <div>
                        <p className="pv-hero-label">Total population{popYear ? ' · ' + popYear : ''}</p>
                        <p className="pv-hero-value">{formatPop(pop)}</p>
                        {dem.urban_rural_split && (
                            <p className="pv-hero-context">{dem.urban_rural_split}</p>
                        )}
                    </div>
                    <div className="pv-hero-footer">
                        <span className="pv-hero-footer-source">{srcStr}</span>
                    </div>
                </motion.div>
            )}
            {urbanSegments.length > 0 && (
                <DonutTile
                    label="Urban / rural"
                    segments={urbanSegments}
                    source={popSource?.publisher ?? 'World Bank WDI'}
                    showCenter={false}
                    animateIn={false}
                />
            )}
            {dem.age_profile_note && (
                <NarrativeTile eyebrow="Age profile" body={dem.age_profile_note} accent="sky" />
            )}
            {dem.education_note && (
                <NarrativeTile eyebrow="Education" body={dem.education_note} accent="amber" />
            )}
            {dem.gender_context_note && (
                <NarrativeTile eyebrow="Gender context" body={dem.gender_context_note} accent="violet" />
            )}
        </motion.div>
    );
}

/* ── Society ──────────────────────────────────────────────────── */
export interface SocietyLayoutData {
    languages?: {
        official?: string[];
        major_spoken?: string[];
        diversity_note?: string;
        delivery_complexity?: string;
        source?: { title?: string; publisher?: string; url?: string; year?: number | string };
    };
    communities?: {
        minorities_note?: string;
        indigenous_note?: string;
        summary?: string;
        sources?: Array<{ title?: string; publisher?: string; url?: string; year?: number | string }>;
    };
}

const COMPLEXITY_TIER: Record<string, number> = {
    low: 1,
    medium: 2,
    high: 3,
    very_high: 4,
};
const COMPLEXITY_PALETTE = ['#1E7A43', '#A9833C', '#C2502E', '#7A1A18'];

export function SocietyLayoutV2({ d, expanded = false }: { d: SocietyLayoutData; expanded?: boolean }) {
    const official = d.languages?.official ?? [];
    const major = d.languages?.major_spoken ?? [];
    const complexity = d.languages?.delivery_complexity;
    const langSource = d.languages?.source ?? d.communities?.sources?.[0];
    const srcLabel: string = langSource?.publisher ?? langSource?.title ?? 'UNESCO World Atlas of Languages';
    const complexityTier = complexity ? COMPLEXITY_TIER[complexity] : undefined;
    const heroLine = official.length
        ? official.slice(0, 3).join(' · ')
        : 'Not declared';

    /* ── Expanded · v3 boxless rows ───────────────────────────── */
    if (expanded) {
        type Note = {
            eyebrow: string;
            body: string;
            source: string;
            accent: 'sky' | 'emerald' | 'amber' | 'violet' | 'rose' | 'slate';
        };
        const notesPool: Note[] = ([
            { eyebrow: 'Linguistic diversity',  body: (d.languages?.diversity_note ?? '').trim(),       source: srcLabel,         accent: 'violet' as const },
            { eyebrow: 'Minorities',            body: (d.communities?.minorities_note ?? '').trim(),    source: 'MRG / dossier',  accent: 'amber'  as const },
            { eyebrow: 'Indigenous communities', body: (d.communities?.indigenous_note ?? '').trim(),   source: 'MRG / dossier',  accent: 'emerald' as const },
            { eyebrow: 'Society summary',       body: (d.communities?.summary ?? '').trim(),            source: 'Dossier',        accent: 'slate'  as const },
        ] satisfies Note[]).filter(n => n.body.length > 0);

        const headNote = notesPool[0];
        const restNotes = notesPool.slice(1);
        const noteRows: Note[][] = [];
        for (let i = 0; i < restNotes.length; i += 2) {
            noteRows.push(restNotes.slice(i, i + 2));
        }

        return (
            <motion.div className="pv-rows" {...LAYOUT}>
                {/* Row 1 · official languages + counts */}
                <div className="pv-row">
                    <FactCard
                        col={6}
                        eyebrow={`Official language${official.length === 1 ? '' : 's'}`}
                        value={heroLine}
                        caption={major.length > 0
                            ? `Also widely spoken · ${major.join(' · ')}`
                            : undefined}
                        source={srcLabel}
                    />
                    <FactCard
                        col={3}
                        eyebrow="Major spoken"
                        value={major.length || ' · '}
                        caption={major.length > 0 ? `Indexed in the dossier` : 'Not on record'}
                    />
                    {complexity && complexityTier ? (
                        <FactCard
                            col={3}
                            eyebrow="Delivery complexity"
                            value={complexity.replace(/_/g, ' ')}
                            caption={`Tier ${complexityTier} of 4`}
                            source="Dossier assessment"
                        />
                    ) : null}
                </div>

                {/* Row 1 absorbs the first available note when langs
                    don't fill all 12 cols evenly · if it didn't get
                    one we still always have the magnitudes row. */}
                {/* Note rows · pairs (col=6 each) */}
                {headNote && (
                    <div className="pv-row">
                        <NoteCard
                            col={6}
                            eyebrow={headNote.eyebrow}
                            body={headNote.body}
                            source={headNote.source}
                            accent={headNote.accent}
                        />
                        {restNotes[0] && (
                            <NoteCard
                                col={6}
                                eyebrow={restNotes[0].eyebrow}
                                body={restNotes[0].body}
                                source={restNotes[0].source}
                                accent={restNotes[0].accent}
                            />
                        )}
                    </div>
                )}
                {noteRows.slice(1).map((row, ri) => (
                    <div key={ri} className="pv-row">
                        {row.map((n, ni) => (
                            <NoteCard
                                key={ni}
                                col={6}
                                eyebrow={n.eyebrow}
                                body={n.body}
                                source={n.source}
                                accent={n.accent}
                            />
                        ))}
                    </div>
                ))}
            </motion.div>
        );
    }

    /* ── Compact · bento ──────────────────────────────────────── */
    return (
        <motion.div className="pv-bento" {...LAYOUT}>
            <motion.div className="pv-hero">
                <div>
                    <p className="pv-hero-label">Official language{official.length === 1 ? '' : 's'}</p>
                    <p className="pv-hero-value" style={{ fontSize: heroLine.length > 24 ? 22 : 30 }}>
                        {heroLine}
                    </p>
                    {major.length > 0 && (
                        <p className="pv-hero-context">
                            Also widely spoken · {major.join(' · ')}
                        </p>
                    )}
                </div>
                <div className="pv-hero-footer">
                    <span className="pv-hero-footer-source">{srcLabel}</span>
                </div>
            </motion.div>
            {complexityTier && complexity ? (
                <TierBadge
                    caption="Delivery complexity"
                    tier={complexityTier}
                    of={4}
                    label={complexity.replace(/_/g, ' ')}
                    palette={COMPLEXITY_PALETTE}
                    source={srcLabel}
                    animateIn={false}
                />
            ) : null}
            {d.languages?.diversity_note && (
                <NarrativeTile eyebrow="Linguistic diversity" body={d.languages.diversity_note} accent="violet" />
            )}
            {d.communities?.minorities_note && (
                <NarrativeTile eyebrow="Minorities" body={d.communities.minorities_note} accent="amber" />
            )}
            {(d.communities?.indigenous_note || d.communities?.summary) && (
                <NarrativeTile
                    eyebrow={d.communities?.indigenous_note ? 'Indigenous communities' : 'Society summary'}
                    body={d.communities?.indigenous_note ?? d.communities?.summary ?? ''}
                    accent={d.communities?.indigenous_note ? 'emerald' : 'slate'}
                />
            )}
        </motion.div>
    );
}

/* ── Information ──────────────────────────────────────────────── */
export interface InformationLayoutData {
    communication_environment?: {
        press_freedom_tier?: string;
        internet_freedom?: string;
        digital_restrictions_note?: string;
        broadcast_environment_note?: string;
        implications_for_space_comm?: string;
    };
}

const PRESS_TIER_LABEL: Record<string, { tier: number; label: string }> = {
    good: { tier: 1, label: 'Good' },
    satisfactory: { tier: 2, label: 'Satisfactory' },
    problematic: { tier: 3, label: 'Problematic' },
    difficult: { tier: 4, label: 'Difficult' },
    very_serious: { tier: 5, label: 'Very serious' },
    not_free: { tier: 5, label: 'Not free' },
    partly_free: { tier: 3, label: 'Partly free' },
    free: { tier: 1, label: 'Free' },
};
const PRESS_PALETTE = ['#10B981', '#5BAE5B', '#F59E0B', '#EF4444', '#7A1A18'];

export function InformationLayoutV2({
    d, pressScore, expanded = false,
}: {
    d: InformationLayoutData;
    pressScore?: number;
    expanded?: boolean;
}) {
    const ce = d.communication_environment ?? {};
    const press = ce.press_freedom_tier ? PRESS_TIER_LABEL[ce.press_freedom_tier] : undefined;
    /* Honest "RSF does not rank this entity" note + the actual cited edition. */
    const pfNote = (ce as { press_freedom_note?: string }).press_freedom_note;
    const pfYear = (ce as { press_freedom_year?: number }).press_freedom_year;
    const pfSrcLabel = (ce as { press_freedom_source?: { label?: string } }).press_freedom_source?.label
        ?? `Reporters Without Borders · WPFI ${pfYear ?? 2026}`;

    /* ── Expanded · v3 boxless rows ───────────────────────────── */
    if (expanded) {
        type Note = {
            eyebrow: string;
            body: string;
            source: string;
            accent: 'sky' | 'emerald' | 'amber' | 'violet' | 'rose' | 'slate';
        };
        const notesPool: Note[] = ([
            { eyebrow: 'Press freedom',                 body: (!press && pressScore == null ? (pfNote ?? '') : '').trim(), source: 'RSF coverage', accent: 'slate'  as const },
            { eyebrow: 'Digital restrictions',          body: (ce.digital_restrictions_note ?? '').trim(),    source: 'Dossier',                accent: 'rose'   as const },
            { eyebrow: 'Broadcast environment',         body: (ce.broadcast_environment_note ?? '').trim(),   source: 'Dossier',                accent: 'amber'  as const },
            { eyebrow: 'Implications for space comms',  body: (ce.implications_for_space_comm ?? '').trim(),  source: 'Analyst note',           accent: 'violet' as const },
        ] satisfies Note[]).filter(n => n.body.length > 0);

        const headNote = notesPool[0];
        const restNotes = notesPool.slice(1);
        const noteRows: Note[][] = [];
        for (let i = 0; i < restNotes.length; i += 2) {
            noteRows.push(restNotes.slice(i, i + 2));
        }

        const pressColor = press ? PRESS_PALETTE[press.tier - 1] : undefined;

        return (
            <motion.div className="pv-rows" {...LAYOUT}>
                {/* Row 1 · three structured facts (press freedom + RSF
                    score + internet freedom). Color-coded value cells
                    via inline style on the press card · the rest in
                    standard navy. */}
                <div className="pv-row">
                    {press && (
                        <FactCard
                            col={4}
                            eyebrow="Press freedom"
                            value={<span style={{ color: pressColor }}>{press.label}</span>}
                            caption={`Tier ${press.tier} of 5 · RSF banding`}
                            source={pfSrcLabel}
                        />
                    )}
                    {pressScore != null && (
                        <FactCard
                            col={4}
                            eyebrow="RSF score"
                            value={pressScore}
                            unit="/ 100"
                            caption="0 = worst · 100 = best"
                            source="RSF World Press Freedom Index"
                        />
                    )}
                    {ce.internet_freedom && (
                        <FactCard
                            col={4}
                            eyebrow="Internet freedom"
                            value={ce.internet_freedom.replace(/_/g, ' ')}
                            caption="Freedom House classification"
                            source="Freedom on the Net (FOTN)"
                        />
                    )}
                </div>

                {headNote && (
                    <div className="pv-row">
                        <NoteCard
                            col={6}
                            eyebrow={headNote.eyebrow}
                            body={headNote.body}
                            source={headNote.source}
                            accent={headNote.accent}
                        />
                        {restNotes[0] && (
                            <NoteCard
                                col={6}
                                eyebrow={restNotes[0].eyebrow}
                                body={restNotes[0].body}
                                source={restNotes[0].source}
                                accent={restNotes[0].accent}
                            />
                        )}
                    </div>
                )}
                {noteRows.slice(1).map((row, ri) => (
                    <div key={ri} className="pv-row">
                        {row.map((n, ni) => (
                            <NoteCard
                                key={ni}
                                col={6}
                                eyebrow={n.eyebrow}
                                body={n.body}
                                source={n.source}
                                accent={n.accent}
                            />
                        ))}
                    </div>
                ))}
            </motion.div>
        );
    }

    /* ── Compact · bento ──────────────────────────────────────── */
    return (
        <motion.div className="pv-bento" {...LAYOUT}>
            {press ? (
                <motion.div className="pv-hero">
                    <div>
                        <p className="pv-hero-label">Press freedom</p>
                        <p className="pv-hero-value" style={{ color: PRESS_PALETTE[press.tier - 1] }}>
                            {press.label}
                        </p>
                        <p className="pv-hero-context">
                            Tier {press.tier} of 5 in the RSF World Press Freedom Index, collapsed
                            into a three-band scale (good / problematic / restricted).
                        </p>
                    </div>
                    <div className="pv-hero-footer">
                        <span className="pv-hero-footer-source">{pfSrcLabel}</span>
                    </div>
                </motion.div>
            ) : pressScore != null ? (
                <motion.div className="pv-hero">
                    <div>
                        <p className="pv-hero-label">Press freedom · RSF score</p>
                        <p className="pv-hero-value">{pressScore}<span className="pv-hero-unit">/ 100</span></p>
                    </div>
                    <div className="pv-hero-footer">
                        <span className="pv-hero-footer-source">Reporters Without Borders · WPFI</span>
                    </div>
                </motion.div>
            ) : pfNote ? (
                <NarrativeTile eyebrow="Press freedom" body={pfNote} accent="slate" />
            ) : null}
            {ce.internet_freedom && (
                <MetricTile
                    label="Internet freedom"
                    value={ce.internet_freedom.replace(/_/g, ' ')}
                    source="Freedom House · FOTN"
                    animateIn={false}
                />
            )}
            {ce.digital_restrictions_note && (
                <NarrativeTile eyebrow="Digital restrictions" body={ce.digital_restrictions_note} accent="rose" />
            )}
            {ce.broadcast_environment_note && (
                <NarrativeTile eyebrow="Broadcast environment" body={ce.broadcast_environment_note} accent="amber" />
            )}
            {ce.implications_for_space_comm && (
                <NarrativeTile
                    eyebrow="Implications for space comms"
                    body={ce.implications_for_space_comm}
                    accent="violet"
                />
            )}
        </motion.div>
    );
}

/* ── Media ────────────────────────────────────────────────────── */

export interface MediaLayoutData {
    public_broadcaster?: ReachBearing & { url?: string };
    mobile_penetration_pct?: number;
    top_newspapers?: Array<ReachBearing & { url?: string }>;
    dominant_social_platform?: string;
    note?: string;
    sources?: Array<{ publisher?: string; title?: string; url?: string; year?: number | string }>;
    confidence?: string;
}

export function MediaLayoutV2({ ml, expanded = false }: { ml?: MediaLayoutData; expanded?: boolean }) {
    if (!ml) {
        return <p className="pv-empty">No media landscape data on record.</p>;
    }
    const pb = ml.public_broadcaster;
    const mobile = ml.mobile_penetration_pct;
    const papers = ml.top_newspapers ?? [];
    const social = ml.dominant_social_platform;
    const src = ml.sources?.[0];
    const srcLabel: string = src?.publisher ?? src?.title ?? 'BBC Country Profiles + ITU';
    /* Source object · use the dossier URL when present so cards can
     * link the attribution. Falls back to a plain label when not. */
    const srcObj: string | { label: string; url: string } = src?.url
        ? { label: srcLabel, url: src.url }
        : srcLabel;
    /* When a newspaper has no URL in the dossier (most countries),
     * fall back to a Wikipedia search so the user still lands on
     * an editorial-grade page about the publication. */
    const paperHref = (name: string, url?: string): string =>
        url ?? `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(name + ' newspaper')}`;

    /* ── Expanded · v3 boxless rows ───────────────────────────── */
    if (expanded) {
        const heroName = pb?.name ?? 'Not on record';

        return (
            <motion.div className="pv-rows" {...LAYOUT}>
                {/* Row 1 · three structured facts (broadcaster +
                    mobile penetration + dominant social platform) */}
                <div className="pv-row">
                    <FactCard
                        col={6}
                        eyebrow="Public broadcaster"
                        value={pb?.url ? (
                            <a
                                href={pb.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ color: 'inherit', textDecoration: 'none' }}
                            >
                                {heroName}
                            </a>
                        ) : heroName}
                        /* "national reach" claimed a base the figure does not have. Most of
                           these come from the Digital News Report, which surveys online news
                           consumers rather than the whole adult population, so where internet
                           penetration is 60 per cent the two denominators are far apart. Each
                           figure's own source now states its base. */
                        caption={<ReachMeta o={pb} className="pv-fact-reach" unit="weekly reach" />}
                        source={srcObj}
                    />
                    {mobile != null && (
                        <FactCard
                            col={3}
                            eyebrow="Mobile subscriptions"
                            value={mobile}
                            caption="Per 100 inhabitants"
                            source={{ label: 'ITU 2023', url: 'https://www.itu.int/en/ITU-D/Statistics/Pages/stat/default.aspx' }}
                        />
                    )}
                    {social && (
                        <FactCard
                            col={3}
                            eyebrow="Dominant social platform"
                            value={social}
                            caption="For news distribution"
                            source={srcObj}
                        />
                    )}
                </div>

                {/* Row 2 · leading newspapers list + editorial note */}
                {(papers.length > 0 || ml.note) && (
                    <div className="pv-row">
                        {papers.length > 0 && (
                            <div className="pv-c6 pv-note pv-note-sky">
                                <p className="pv-note-eyebrow">Leading newspapers</p>
                                <ul className="pv-papers-list" style={{ marginTop: 4 }}>
                                    {papers.slice(0, 5).map((p, i) => {
                                        const name = p.name ?? '—';
                                        const href = paperHref(name, p.url);
                                        return (
                                            <li key={i} className="pv-papers-item">
                                                <a
                                                    href={href}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="pv-papers-name"
                                                    title={p.url ? `Visit ${name}` : `Search ${name}`}
                                                >
                                                    {name}
                                                </a>
                                                <ReachMeta o={p} className="pv-papers-meta" unit="reach" />
                                            </li>
                                        );
                                    })}
                                </ul>
                                <p className="pv-note-source">
                                    {typeof srcObj === 'string' ? srcObj : (
                                        <a href={srcObj.url} target="_blank" rel="noopener noreferrer" className="pv-src-link">
                                            {srcObj.label}
                                        </a>
                                    )}
                                </p>
                            </div>
                        )}
                        {ml.note && (
                            <NoteCard
                                col={6}
                                eyebrow="Editorial note"
                                body={ml.note}
                                source={srcObj}
                                accent="slate"
                            />
                        )}
                    </div>
                )}
            </motion.div>
        );
    }

    /* ── Compact · bento ──────────────────────────────────────── */
    const topPapers = papers.slice(0, 4);
    return (
        <motion.div className="pv-bento" {...LAYOUT}>
            {pb?.name ? (
                <motion.div
                    className="pv-hero"
                    onClick={pb.url ? () => window.open(pb.url, '_blank', 'noopener,noreferrer') : undefined}
                    style={pb.url ? { cursor: 'pointer' } : undefined}
                >
                    <div>
                        <p className="pv-hero-label">Public broadcaster</p>
                        <p className="pv-hero-value" style={{ fontSize: pb.name.length > 14 ? 26 : 34 }}>
                            {pb.name}
                        </p>
                        {pb.reach_pct != null ? (
                            <p className="pv-hero-context">
                                <strong style={{ color: 'var(--navy)', fontWeight: 700 }}>{pb.reach_pct}%</strong> weekly reach, on the base its source states rather than the whole population.
                            </p>
                        ) : (
                            <p className="pv-hero-context">
                                <ReachMeta o={pb} className="pv-hero-reach" />
                            </p>
                        )}
                    </div>
                    <div className="pv-hero-footer">
                        <span className="pv-hero-footer-source">{srcLabel}</span>
                    </div>
                </motion.div>
            ) : null}
            {mobile != null && (
                <MetricTile
                    label="Mobile subscriptions"
                    value={mobile}
                    unit="per 100"
                    source="ITU 2023"
                    animateIn={false}
                />
            )}
            {social && (
                <NarrativeTile eyebrow="Dominant social platform" body={social} accent="sky" />
            )}
            {topPapers.length > 0 && (
                <div className="pv-card pv-papers">
                    <p className="pv-papers-eyebrow">Leading newspapers</p>
                    <ul className="pv-papers-list">
                        {topPapers.map((p, i) => (
                            <li key={i} className="pv-papers-item">
                                {p.url ? (
                                    <a
                                        href={p.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="pv-papers-name"
                                    >
                                        {p.name ?? '—'}
                                    </a>
                                ) : (
                                    <span className="pv-papers-name">{p.name ?? '—'}</span>
                                )}
                                <ReachMeta o={p} className="pv-papers-meta" unit="reach" />
                            </li>
                        ))}
                    </ul>
                    <p className="pv-papers-source">{srcLabel}</p>
                </div>
            )}
            {ml.note && (
                <NarrativeTile eyebrow="Editorial note" body={ml.note} accent="slate" />
            )}
        </motion.div>
    );
}

/* ─────────────────────────────────────────────────────────────────
   SocietyMergedLayoutV2 · the v3 reorg consolidator.

   The original Profile tab had three soft-context sub-tabs (Society
   / Information / Media) that read as the same thematic block but
   forced the user to switch tabs to assemble the narrative. The new
   `Context` top-level collapses them into one sub-tab so the
   operator gets the social environment + press environment + media
   reach as a single editorial spread.

   The legacy layouts (`SocietyLayoutV2`, `InformationLayoutV2`,
   `MediaLayoutV2`) remain exported for the compact panel and for
   any consumer still wired to the per-subtab views.
   ───────────────────────────────────────────────────────────────── */

const PRESS_TIER_LABEL_MERGED: Record<string, { tier: number; label: string }> = PRESS_TIER_LABEL;
const PRESS_PALETTE_MERGED: string[] = PRESS_PALETTE;

export function SocietyMergedLayoutV2({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    d, pressScore, expanded = false,
}: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    d: any;
    pressScore?: number;
    expanded?: boolean;
}) {
    /* ── Language fields ──────────────────────────────────────── */
    const official: string[] = d.languages?.official ?? [];
    const major: string[] = d.languages?.major_spoken ?? [];
    const langSource = d.languages?.source ?? d.communities?.sources?.[0];
    const langSrcLabel: string = langSource?.publisher ?? langSource?.title ?? 'UNESCO World Atlas of Languages';
    const heroLine = official.length ? official.slice(0, 3).join(' · ') : 'Not declared';

    /* ── Press freedom + internet freedom (former Information) ── */
    const ce = d.communication_environment ?? {};
    const press = ce.press_freedom_tier ? PRESS_TIER_LABEL_MERGED[ce.press_freedom_tier] : undefined;
    const pressColor = press ? PRESS_PALETTE_MERGED[press.tier - 1] : undefined;

    /* ── Media landscape (former Media) ───────────────────────── */
    const ml = d.media_landscape;
    const pb = ml?.public_broadcaster;
    const mobile = ml?.mobile_penetration_pct;
    const papers = ml?.top_newspapers ?? [];
    const social = ml?.dominant_social_platform;
    const mediaSrc = ml?.sources?.[0];
    const mediaSrcObj: string | { label: string; url: string } = mediaSrc?.url
        ? { label: mediaSrc.publisher ?? mediaSrc.title ?? 'Media source', url: mediaSrc.url }
        : (mediaSrc?.publisher ?? 'BBC Country Profiles + ITU');
    const paperHref = (n: string, u?: string): string =>
        u ?? `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(n + ' newspaper')}`;

    /* ── Editorial notes (former Society + Information + Media) ─ */
    type Note = {
        eyebrow: string;
        body: string;
        source: string | { label: string; url: string };
        accent: 'sky' | 'emerald' | 'amber' | 'violet' | 'rose' | 'slate';
    };
    const notesPool: Note[] = ([
        { eyebrow: 'Linguistic diversity',          body: (d.languages?.diversity_note ?? '').trim(),                  source: langSrcLabel,             accent: 'violet'  as const },
        { eyebrow: 'Minorities',                    body: (d.communities?.minorities_note ?? '').trim(),               source: 'MRG / dossier',          accent: 'amber'   as const },
        { eyebrow: 'Indigenous communities',        body: (d.communities?.indigenous_note ?? '').trim(),               source: 'MRG / dossier',          accent: 'emerald' as const },
        { eyebrow: 'Digital restrictions',          body: (ce.digital_restrictions_note ?? '').trim(),                 source: 'Dossier · analyst note', accent: 'rose'    as const },
        { eyebrow: 'Broadcast environment',         body: (ce.broadcast_environment_note ?? '').trim(),                source: 'Dossier · analyst note', accent: 'amber'   as const },
        { eyebrow: 'Implications for space comms',  body: (ce.implications_for_space_comm ?? '').trim(),               source: 'Analyst note',           accent: 'violet'  as const },
        { eyebrow: 'Editorial note · media',        body: (ml?.note ?? '').trim(),                                     source: mediaSrcObj,              accent: 'slate'   as const },
    ] satisfies Note[]).filter(n => n.body.length > 0);

    /* When rendered inside the small floating panel we keep the
     * legacy three-block stack · simpler to scan in 444 px. */
    if (!expanded) {
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <SocietyLayoutV2 d={d} expanded={false} />
                <InformationLayoutV2 d={d} pressScore={pressScore} expanded={false} />
                <MediaLayoutV2 ml={d.media_landscape} expanded={false} />
            </div>
        );
    }

    return (
        <motion.div className="pv-rows" {...LAYOUT}>
            {/* Row 1 · Society · official languages + press freedom + internet freedom */}
            <div className="pv-row">
                <FactCard
                    col={6}
                    eyebrow={`Official language${official.length === 1 ? '' : 's'}`}
                    value={heroLine}
                    caption={major.length > 0
                        ? `Also widely spoken · ${major.join(' · ')}`
                        : undefined}
                    source={langSrcLabel}
                />
                {press && (
                    <FactCard
                        col={3}
                        eyebrow="Press freedom"
                        value={<span style={{ color: pressColor }}>{press.label}</span>}
                        caption={`Tier ${press.tier} of 5 · RSF banding`}
                        source={{ label: 'Reporters Without Borders · WPFI 2024', url: 'https://rsf.org/en/index' }}
                    />
                )}
                {ce.internet_freedom && (
                    <FactCard
                        col={3}
                        eyebrow="Internet freedom"
                        value={ce.internet_freedom.replace(/_/g, ' ')}
                        caption="Freedom House classification"
                        source={{ label: 'Freedom on the Net', url: 'https://freedomhouse.org/report/freedom-net' }}
                    />
                )}
            </div>

            {/* Row 2 · Media · broadcaster + mobile + social */}
            {ml && (
                <div className="pv-row">
                    <FactCard
                        col={6}
                        eyebrow="Public broadcaster"
                        value={pb?.url ? (
                            <a
                                href={pb.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ color: 'inherit', textDecoration: 'none' }}
                            >
                                {pb?.name ?? 'Not on record'}
                            </a>
                        ) : (pb?.name ?? 'Not on record')}
                        /* "national reach" claimed a base the figure does not have. Most of
                           these come from the Digital News Report, which surveys online news
                           consumers rather than the whole adult population, so where internet
                           penetration is 60 per cent the two denominators are far apart. Each
                           figure's own source now states its base. */
                        caption={<ReachMeta o={pb} className="pv-fact-reach" unit="weekly reach" />}
                        source={mediaSrcObj}
                    />
                    {mobile != null && (
                        <FactCard
                            col={3}
                            eyebrow="Mobile subscriptions"
                            value={mobile}
                            caption="Per 100 inhabitants"
                            source={{ label: 'ITU 2023', url: 'https://www.itu.int/en/ITU-D/Statistics/Pages/stat/default.aspx' }}
                        />
                    )}
                    {social && (
                        <FactCard
                            col={3}
                            eyebrow="Dominant social platform"
                            value={social}
                            caption="For news distribution"
                            source={mediaSrcObj}
                        />
                    )}
                </div>
            )}

            {/* Row 3 · Leading newspapers · only when present */}
            {papers.length > 0 && (
                <div className="pv-row">
                    <div className="pv-c12 pv-bulletlist">
                        <p className="pv-bulletlist-title">Leading newspapers</p>
                        <ul className="pv-bulletlist-items">
                            {papers.slice(0, 8).map((p: { name?: string; url?: string; reach_pct?: number; circulation?: number }, i: number) => {
                                const name = p.name ?? '—';
                                const href = paperHref(name, p.url);
                                return (
                                    <li key={i}>
                                        <span className="pv-bulletlist-marker" aria-hidden />
                                        <span className="pv-bulletlist-label">
                                            <a
                                                href={href}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                style={{ color: 'inherit', textDecoration: 'none' }}
                                                title={p.url ? `Visit ${name}` : `Search ${name}`}
                                            >
                                                {name}
                                            </a>
                                            <span style={{ marginLeft: 8, color: 'var(--ink-faint)' }} aria-hidden>·</span>
                                            <ReachMeta o={p} className="pv-bulletlist-reach" unit="reach" />
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                        <p className="pv-bulletlist-source">
                            {typeof mediaSrcObj === 'string' ? mediaSrcObj : (
                                <a href={mediaSrcObj.url} target="_blank" rel="noopener noreferrer" className="pv-src-link">
                                    {mediaSrcObj.label}
                                </a>
                            )}
                        </p>
                    </div>
                </div>
            )}

            {/* Note rows · all categorized notes in pairs col=6 */}
            {(() => {
                const noteRows: Note[][] = [];
                for (let i = 0; i < notesPool.length; i += 2) {
                    noteRows.push(notesPool.slice(i, i + 2));
                }
                return noteRows.map((row, ri) => (
                    <div key={ri} className="pv-row">
                        {row.map((n, ni) => (
                            <NoteCard
                                key={ni}
                                col={6}
                                eyebrow={n.eyebrow}
                                body={n.body}
                                source={n.source}
                                accent={n.accent}
                            />
                        ))}
                    </div>
                ));
            })()}
        </motion.div>
    );
}
