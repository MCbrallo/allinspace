'use client';

import { useMemo, useState } from 'react';
import FloatingWindow from './FloatingWindow';
import { useWorkspace, type JurisdictionView } from './workspaceStore';
import {
    DIMENSIONS, WEIGHT_PRESETS,
    allJurisdictions, rankJurisdictions,
    RESEARCHED_JURISDICTIONS, JURISDICTIONS,
    type Weights, type DimensionKey, type CountryScore,
} from '@/lib/jurisdiction';
import { scoreJurisdictions, viewScore } from './jurisdictionScores';
import { ACTIVITY_KEYS, ACTIVITY_LABEL, type SpaceActivity, type ScenarioInput } from '@/lib/jurisdiction/scenario';
import { FEATURED_TREATIES } from '@/lib/database/featuredTreaties';
import { signatoriesFor } from '@/lib/treaties';
import { track } from '@/lib/analytics';
import { resolveByISO3 } from '@/lib/countryRegistry';
import VentureMemo from './VentureMemo';

/**
 * FL1 · Jurisdiction Simulator — data-first redesign.
 *
 * The earlier window crammed three different jobs into one narrow panel and
 * asked the user to weight ten dimensions on subjective 0-10 sliders. The
 * redesign drops the sliders entirely (a weighting nobody could defend) and
 * the pill filters, and reframes the tool around two honest questions:
 *
 *   1 · COMPARE  — "which jurisdictions lead on a REAL measure?" A single
 *        "Rank by" selector chooses an objective lens: overall readiness, any
 *        one of the ten sourced dimensions, or a documented goal preset. The
 *        globe and the country rail reorder by it; clicking a country opens
 *        its sourced ten-dimension profile. No subjective dial — you pick a
 *        published measure and the data ranks itself.
 *   2 · MODEL A VENTURE — the Scenario engine as a decision memo, in a
 *        two-pane workbench: the inputs on the left, the sourced friction
 *        memo on the right, side by side rather than stacked and scrolly.
 *
 * Treaty membership stays a first-class third tab so it is never orphaned.
 *
 * The "Rank by" selector writes BOTH `jurisdictionView` (the painted
 * dimension) and `weights` (a preset profile for the headline / goal lenses)
 * to the store. `useMapPaintContext` memoises `scoreJurisdictions(weights)`
 * off that value, so the globe and the rail repaint / reorder through the
 * existing layout animation. The weights are no longer user-editable — they
 * are a fixed, published profile behind each named lens — so the score stays
 * reproducible and defensible. State is session-only; leaving the tool resets
 * to the balanced overall lens (workspaceStore.setActiveTool).
 */

/** One-line summaries for the treaty rows · what each instrument is
 *  about, in the project copy style (simple, professional, no hyphens or
 *  dashes). Drawn from the editorial descriptions in featuredTreaties.ts
 *  so the rows stay faithful to the curated source. */

/** Live Artemis Accords signatory count from the merged treaty dataset
 *  (dossier registry layered with the Wikidata snapshot), so the blurb
 *  never goes stale when the roster grows. */
const ARTEMIS_SIGNATORY_COUNT = signatoriesFor('artemis-accords').length;

const TREATY_BLURBS: Record<string, string> = {
    'outer-space-treaty':
        'The foundational charter of space law. Bans national appropriation, requires peaceful use and state responsibility for all activity.',
    'rescue-agreement':
        'Obliges states to rescue astronauts in distress and return them, and to return recovered space objects to the launching state.',
    'liability-convention':
        'Makes a launching state liable for damage its space objects cause, with binding rules for compensation claims.',
    'registration-convention':
        'Requires launching states to register their space objects and report them to a public UN registry.',
    'moon-agreement':
        'Extends space law to the Moon as the common heritage of mankind. No major spacefaring state has ratified it.',
    'artemis-accords':
        `US led principles for civil exploration, including a framework for space resource use. ${ARTEMIS_SIGNATORY_COUNT} signatories.`,
    'mtcr':
        'Informal export controls limiting the spread of missile and launch technology. 35 partner states.',
    'hcoc':
        'Voluntary code of restraint and advance launch notifications for ballistic missiles. 145 subscribing states.',
};

/** The 8 instruments the treaty mask paints · catalogue order from
 *  featuredTreaties.ts. Each carries its short code, full name, year and a
 *  one-line summary so the picker can render explanatory full-width rows. */
const TREATY_INSTRUMENTS = Object.entries(FEATURED_TREATIES).map(([id, t]) => ({
    id,
    label: t.shortName,
    name: t.name,
    year: t.year,
    blurb: TREATY_BLURBS[id] ?? '',
}));

/** Balanced is an even weight over every dimension · the headline lens. */
const BALANCED_WEIGHTS: Weights = Object.fromEntries(
    DIMENSIONS.map(d => [d.key, 5]),
) as Weights;

const presetById = (id: string): Weights | null =>
    WEIGHT_PRESETS.find(p => p.id === id)?.weights ?? null;

/** Default the window resets to · the balanced overall lens. Exported so the
 *  store can reset to the exact same object on leaving the tool. */
export const DEFAULT_SIM_WEIGHTS: Weights = BALANCED_WEIGHTS;

/**
 * The "Rank by" lenses · the single control that replaced the sliders.
 *
 * Each lens is an OBJECTIVE measure, not a subjective dial:
 *   · the headline overall readiness (balanced weighting),
 *   · any one of the ten sourced dimensions (painted directly), or
 *   · a documented goal preset (a published weight profile, named honestly).
 *
 * Selecting a lens writes `view` (the painted dimension) and `weights` (the
 * profile) to the store; the map and rail follow. `note` is the plain-English
 * line shown beneath the selector so the measure is never mysterious.
 */
interface RankLens {
    id: string;
    label: string;
    group: 'headline' | 'goal';
    view: JurisdictionView;
    weights: Weights;
    note: string;
}

const HEADLINE_LENS: RankLens = {
    id: 'overall', label: 'Overall readiness', group: 'headline',
    view: 'total', weights: BALANCED_WEIGHTS,
    note: 'The balanced average of all ten sourced dimensions.',
};

const DIMENSION_LENSES: RankLens[] = DIMENSIONS.map(d => ({
    id: `dim:${d.key}`,
    label: d.label,
    group: 'headline',
    view: d.key as JurisdictionView,
    weights: BALANCED_WEIGHTS,
    note: d.blurb,
}));

const GOAL_LENSES: RankLens[] = [
    {
        id: 'goal:speed', label: 'Best for fast launch', group: 'goal',
        view: 'total', weights: presetById('speed') ?? BALANCED_WEIGHTS,
        note: 'Weighted toward licensing speed, spectrum and a proven recent track record.',
    },
    {
        id: 'goal:cost', label: 'Best for low cost', group: 'goal',
        view: 'total', weights: presetById('cost') ?? BALANCED_WEIGHTS,
        note: 'Weighted toward the lowest tax, insurance and operating burden.',
    },
    {
        id: 'goal:certainty', label: 'Best for legal certainty', group: 'goal',
        view: 'total', weights: presetById('certainty') ?? BALANCED_WEIGHTS,
        note: 'Weighted toward a mature, predictable, well-regarded regime.',
    },
];

const ALL_LENSES: RankLens[] = [HEADLINE_LENS, ...DIMENSION_LENSES, ...GOAL_LENSES];

/** One-line plain explanation of each activity · sentence case, no jargon,
 *  so a non-expert understands the field from its option alone. */
const ACTIVITY_BLURB: Record<SpaceActivity, string> = {
    'orbital-launch': 'Building and flying a rocket to orbit.',
    'satellite-operation': 'Running a satellite or constellation in orbit.',
    'remote-sensing': 'Operating an Earth observation or imaging satellite.',
    'space-resources': 'Extracting and using resources in space.',
    'human-spaceflight': 'Carrying people to or through space.',
};

/** Sensible opening venture · a worked example so the memo is populated on
 *  first open without the user configuring anything. A satellite operator
 *  incorporated in the United States, launching domestically, with a
 *  foreign-sourced component from France. */
const DEFAULT_VENTURE: ScenarioInput = {
    activity: 'satellite-operation',
    operatorIso: 'USA',
    launchIso: 'USA',
    payloadOriginIsos: ['FRA'],
};

/** The country option list for the venture pickers · every assessed
 *  jurisdiction, alphabetical by name. Computed once. */
const COUNTRY_OPTIONS: { iso3: string; name: string }[] =
    allJurisdictions()
        .map(p => ({ iso3: p.iso3, name: p.name }))
        .sort((a, b) => a.name.localeCompare(b.name));

/** Coverage counts derived from the dataset, never hardcoded · the copy can
 *  no longer drift from the real number of profiles as the set grows. */
const TOTAL_N = JURISDICTIONS.length;
const RESEARCHED_N = RESEARCHED_JURISDICTIONS.length;
const SKELETON_N = TOTAL_N - RESEARCHED_N;

/** True when two weight maps are identical across every dimension. */
function weightsEqual(a: Weights, b: Weights): boolean {
    return DIMENSIONS.every(d => (a[d.key] || 0) === (b[d.key] || 0));
}

/** Serialise weights into the compact `w` deep-link param ·
 *  dimension order is the DIMENSIONS order, values 0-10, comma
 *  joined. The consumer in explore/page.tsx reads the same order. */
export function serializeWeights(w: Weights): string {
    return DIMENSIONS.map(d => Math.round(w[d.key] || 0)).join(',');
}

/** Parse the `w` deep-link param back into a Weights map. Returns
 *  null when the shape is wrong so a malformed link is ignored
 *  rather than corrupting state. */
export function parseWeights(raw: string | null): Weights | null {
    if (!raw) return null;
    const parts = raw.split(',');
    if (parts.length !== DIMENSIONS.length) return null;
    const out = {} as Weights;
    for (let i = 0; i < DIMENSIONS.length; i++) {
        const n = Number(parts[i]);
        if (!Number.isFinite(n) || n < 0 || n > 10) return null;
        out[DIMENSIONS[i].key] = Math.round(n);
    }
    return out;
}

/** CSV cell escaper · wrap in quotes and double any embedded quotes. */
function csvCell(v: string | number): string {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function JurisdictionSimWindow() {
    const {
        activeTool, weights, setWeights, select,
        setActivePaint,
        treatyMaskId, setTreatyMaskId,
        jurisdictionView, setJurisdictionView,
    } = useWorkspace();

    /* #6 fix · the sim is right-anchored and the CountryListRail is
     * left-anchored; on a phone both clamp toward full width and collide.
     * Under 720px mount the sim FOLDED to its reopener pill so the country
     * rail is the single left/centre occupant. Evaluated once at mount and
     * only honoured by FloatingWindow when no persisted geometry exists. */
    const [mountFolded] = useState(
        () => typeof window !== 'undefined' && window.matchMedia('(max-width: 719px)').matches,
    );

    /* Which tab is showing · the three jobs of the tool. Text tabs, not pills. */
    const [tab, setTab] = useState<'compare' | 'treaties' | 'venture'>('compare');

    /* The venture being modelled · opens populated with a real worked
     * example so the memo renders on first open, then the user tweaks. */
    const [venture, setVenture] = useState<ScenarioInput>(DEFAULT_VENTURE);

    /* The lens currently driving the ranking, derived from the store so a
     * deep link or a reset stays in sync. A non-total view is a single
     * dimension; a total view is the balanced headline unless the weights
     * match a goal preset. */
    const currentLensId = useMemo(() => {
        if (jurisdictionView !== 'total') return `dim:${jurisdictionView}`;
        const goal = GOAL_LENSES.find(l => weightsEqual(l.weights, weights));
        return goal ? goal.id : 'overall';
    }, [jurisdictionView, weights]);

    const currentLens = ALL_LENSES.find(l => l.id === currentLensId) ?? HEADLINE_LENS;

    /* The window's own top-six preview · the same scores the rail and the
     * choropleth read, sorted by the active lens. A satisfying, in-window
     * read of "who leads right now" without leaving for the rail. */
    const topList = useMemo(() => {
        const scores = scoreJurisdictions(weights);
        return [...scores.values()]
            .map(cs => ({ cs, s: viewScore(cs, jurisdictionView) }))
            .filter((r): r is { cs: CountryScore; s: number } => r.s != null)
            .sort((a, b) => b.s - a.s)
            .slice(0, 6);
    }, [weights, jurisdictionView]);

    /* Mount only on the FL1 surface · the Jurisdiction tool.
     * Every other tool keeps it unmounted. */
    if (activeTool !== 'jurisdiction') return null;

    /* Tab handlers · each sets the map paint so the globe + rail follow.
     *
     * They also used to set `jurisdictionSurface`, in lockstep: 'treaty'
     * exactly when the paint was 'treaty' and 'readiness' otherwise. No
     * component ever read it, and it could not have said anything the
     * paint was not already saying. Gone.
     * Compare and venture both leave the map on the readiness choropleth
     * (the venture highlights its operator / launch country over it);
     * treaty paint needs a mask, so default to the first instrument. */
    const showCompare = () => {
        setTab('compare');
        setActivePaint('policy');
    };
    const showTreaties = () => {
        setTab('treaties');
        if (!treatyMaskId) setTreatyMaskId(TREATY_INSTRUMENTS[0].id);
        setActivePaint('treaty');
    };
    const showVenture = () => {
        setTab('venture');
        setActivePaint('policy');
        track('paint_select', { paint: 'venture_memo' });
    };

    /* Apply a "Rank by" lens · writes the painted dimension and the weight
     * profile to the store; the map and rail reorder through the existing
     * memoised paint context. */
    const applyLens = (id: string) => {
        const lens = ALL_LENSES.find(l => l.id === id);
        if (!lens) return;
        setJurisdictionView(lens.view);
        setWeights({ ...lens.weights });
        track('paint_select', { paint: `rank_by:${id}` });
    };

    /* Venture mutators · each produces a fresh ScenarioInput so the memo's
     * useMemo re-runs. */
    const setActivity = (a: SpaceActivity) => setVenture(v => ({ ...v, activity: a }));
    const setOperator = (iso: string) => setVenture(v => ({ ...v, operatorIso: iso }));
    const setLaunch = (iso: string) => setVenture(v => ({ ...v, launchIso: iso }));
    const toggleOrigin = (iso: string) => setVenture(v => ({
        ...v,
        payloadOriginIsos: v.payloadOriginIsos.includes(iso)
            ? v.payloadOriginIsos.filter(o => o !== iso)
            : [...v.payloadOriginIsos, iso],
    }));
    const applySwap = (operatorIso: string, launchIso: string) =>
        setVenture(v => ({ ...v, operatorIso, launchIso }));

    const copyLink = () => {
        if (typeof window === 'undefined') return;
        const url = new URL(window.location.href);
        url.search = '';
        url.searchParams.set('tool', 'jurisdiction');
        url.searchParams.set('w', serializeWeights(weights));
        try {
            void navigator.clipboard?.writeText(url.toString());
        } catch { /* clipboard unavailable · ignore */ }
        track('share_link_copy', { surface: 'jurisdiction_sim' });
    };

    const exportCsv = () => {
        if (typeof window === 'undefined') return;
        const r = rankJurisdictions(allJurisdictions(), weights, {});
        const all = [...r.ranked, ...r.flagged];
        const header = ['rank', 'iso3', 'country', 'score', 'coverage', 'provisional', 'data_thin'];
        const lines = [header.map(csvCell).join(',')];
        all.forEach((c, i) => {
            lines.push([
                csvCell(i + 1),
                csvCell(c.iso3),
                csvCell(c.name),
                csvCell(c.total.toFixed(1)),
                csvCell(`${c.coverage}/${c.coverageTotal}`),
                csvCell(c.provisional ? 'yes' : 'no'),
                csvCell(c.insufficientData ? 'yes' : 'no'),
            ].join(','));
        });
        lines.push('');
        lines.push(csvCell(
            `Source: ALL IN SPACE Jurisdiction Simulator · ${RESEARCHED_N} researched + ${SKELETON_N} skeleton-tier of 208 countries · `
            + 'reproducible from the published scoring engine · '
            + 'coverage is the count of the 10 dimensions backed by data; a weighted '
            + 'dimension with no data is scored conservatively (not dropped), so gaps '
            + 'cannot lift a score · provisional = coverage below 8 of 10 · '
            + 'weights ' + serializeWeights(weights) + ' (' + DIMENSIONS.map(d => d.key).join('/') + ').',
        ));
        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
        const href = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = href;
        a.download = 'allinspace-jurisdiction-ranking.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(href);
        track('pdf_export', { surface: 'jurisdiction_csv' });
    };

    return (
        <FloatingWindow
            id="jurisdiction-sim"
            title="JURISDICTION SIMULATOR"
            subtitle={`${TOTAL_N} jurisdictions · ${RESEARCHED_N} researched + ${SKELETON_N} skeleton`}
            defaultSide="right"
            defaultOffset={20}
            defaultTop={108}
            defaultW={624}
            defaultH={600}
            minW={320}
            minH={360}
            resizable
            defaultMinimized={mountFolded}
        >
            <div className="ws-jsim">
                {/* ── TABS · the three jobs of the tool. Text tabs with an
                    underline indicator · no pills. ─────────────────────── */}
                <div className="ws-jsim-tabs" role="tablist" aria-label="Jurisdiction tool">
                    <button
                        type="button" role="tab" className="ws-jsim-tab"
                        data-active={tab === 'compare' || undefined}
                        aria-selected={tab === 'compare' ? 'true' : 'false'}
                        onClick={showCompare}
                    >
                        Compare jurisdictions
                    </button>
                    <button
                        type="button" role="tab" className="ws-jsim-tab"
                        data-active={tab === 'treaties' || undefined}
                        aria-selected={tab === 'treaties' ? 'true' : 'false'}
                        onClick={showTreaties}
                    >
                        Treaties
                    </button>
                    <button
                        type="button" role="tab" className="ws-jsim-tab"
                        data-active={tab === 'venture' || undefined}
                        aria-selected={tab === 'venture' ? 'true' : 'false'}
                        onClick={showVenture}
                    >
                        Model a venture
                    </button>
                </div>

                <div className="ws-jsim-scroll">
                    {tab === 'compare' ? (
                        <div className="ws-jrank">
                            {/* ── RANK BY · the single objective control that
                                replaced the sliders. ───────────────────── */}
                            <p className="ws-jsim-eyebrow">Rank {TOTAL_N} jurisdictions by</p>
                            <div className="ws-jrank-selectwrap">
                                <select
                                    className="ws-jrank-select"
                                    value={currentLensId}
                                    onChange={e => applyLens(e.target.value)}
                                    aria-label="Rank jurisdictions by"
                                >
                                    <option value={HEADLINE_LENS.id}>{HEADLINE_LENS.label}</option>
                                    <optgroup label="By dimension">
                                        {DIMENSION_LENSES.map(l => (
                                            <option key={l.id} value={l.id}>{l.label}</option>
                                        ))}
                                    </optgroup>
                                    <optgroup label="By goal">
                                        {GOAL_LENSES.map(l => (
                                            <option key={l.id} value={l.id}>{l.label}</option>
                                        ))}
                                    </optgroup>
                                </select>
                                <svg className="ws-jrank-caret" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
                                    <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </div>
                            <p className="ws-jrank-note">{currentLens.note}</p>

                            {/* ── TOP RIGHT NOW · in-window leaderboard ───── */}
                            <p className="ws-jsim-eyebrow ws-jrank-toplabel">Top right now</p>
                            {topList.length === 0 ? (
                                <p className="ws-fw-empty">No country has data for this measure yet.</p>
                            ) : (
                                <ol className="ws-jrank-list">
                                    {topList.map((r, i) => (
                                        <li key={r.cs.iso3}>
                                            <button
                                                type="button"
                                                className="ws-jrank-row"
                                                onClick={() => select({ type: 'country', iso3: r.cs.iso3, name: r.cs.name })}
                                                title={`Open ${r.cs.name}`}
                                            >
                                                <span className="ws-jrank-rank">{i + 1}</span>
                                                <OriginFlag iso3={r.cs.iso3} />
                                                <span className="ws-jrank-name">{r.cs.name}</span>
                                                {r.cs.tier === 'skeleton' && (
                                                    <span className="ws-jrank-tier" title="Skeleton tier · treaty, FDI and tax only, scored on a conservative floor">skeleton</span>
                                                )}
                                                <span className="ws-jrank-bar" aria-hidden>
                                                    <span className="ws-jrank-bar-fill" style={{ width: `${Math.round(r.s)}%` }} />
                                                </span>
                                                <span className="ws-jrank-score">{Math.round(r.s)}</span>
                                            </button>
                                        </li>
                                    ))}
                                </ol>
                            )}

                            <p className="ws-jrank-foot">
                                Full ranking in the country list on the left. Click any country to
                                open its sourced ten-dimension profile.
                            </p>
                            <p className="ws-jrank-cov">
                                Every numeric metric is scored against a fixed, published real-world
                                scale, not against the countries on screen, so a score never moves
                                when a country is added or removed. A dimension with no verifiable
                                data is never invented · it is scored conservatively and the country
                                is marked provisional. {TOTAL_N} of 208 countries are covered · {RESEARCHED_N} fully
                                researched plus {SKELETON_N} skeleton-tier (tagged in the list); the rest show no data.
                            </p>

                            <div className="ws-jsim-actions">
                                <button type="button" className="ws-fw-btn ws-jsim-action" onClick={copyLink}>
                                    Copy link
                                </button>
                                <button type="button" className="ws-fw-btn ws-jsim-action" onClick={exportCsv}>
                                    Export CSV
                                </button>
                            </div>
                        </div>
                    ) : tab === 'treaties' ? (
                        <>
                            {/* ── TREATY INSTRUMENT · explanatory full-width
                                rows, not pills. The map paints signatories. ── */}
                            <p className="ws-jsim-eyebrow">Paint the map by membership of</p>
                            <div className="ws-jsim-treaties" role="group" aria-label="Treaty instrument">
                                {TREATY_INSTRUMENTS.map(t => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        className="ws-jsim-treaty"
                                        data-active={treatyMaskId === t.id || undefined}
                                        onClick={() => setTreatyMaskId(t.id)}
                                        title={t.name}
                                    >
                                        <span className="ws-jsim-treaty-head">
                                            <span className="ws-jsim-treaty-name">
                                                <span className="ws-jsim-treaty-code">{t.label}</span>
                                                {t.name}
                                            </span>
                                            <span className="ws-jsim-treaty-year">{t.year}</span>
                                        </span>
                                        <span className="ws-jsim-treaty-desc">{t.blurb}</span>
                                    </button>
                                ))}
                            </div>
                            <p className="ws-jrank-foot">
                                The map paints signatories of the chosen instrument · ratified, signed
                                only, or no record. The country list on the left reorders to match.
                            </p>
                        </>
                    ) : (
                        /* ── MODEL A VENTURE · the two-pane workbench. Inputs on
                            the left, the sourced friction memo on the right. ─── */
                        <div className="ws-vm-workbench">
                            <div className="ws-vm-form">
                                <p className="ws-jsim-eyebrow">Your venture</p>
                                <label className="ws-vm-field">
                                    <span className="ws-vm-field-label">Activity</span>
                                    <select
                                        className="ws-vm-select"
                                        value={venture.activity}
                                        onChange={e => setActivity(e.target.value as SpaceActivity)}
                                    >
                                        {ACTIVITY_KEYS.map(a => (
                                            <option key={a} value={a}>{ACTIVITY_LABEL[a]}</option>
                                        ))}
                                    </select>
                                    <span className="ws-vm-field-help">{ACTIVITY_BLURB[venture.activity]}</span>
                                </label>

                                <label className="ws-vm-field">
                                    <span className="ws-vm-field-label">Incorporated in</span>
                                    <select
                                        className="ws-vm-select"
                                        value={venture.operatorIso}
                                        onChange={e => setOperator(e.target.value)}
                                    >
                                        {COUNTRY_OPTIONS.map(c => (
                                            <option key={c.iso3} value={c.iso3}>{c.name}</option>
                                        ))}
                                    </select>
                                </label>

                                <label className="ws-vm-field">
                                    <span className="ws-vm-field-label">Launching from</span>
                                    <select
                                        className="ws-vm-select"
                                        value={venture.launchIso}
                                        onChange={e => setLaunch(e.target.value)}
                                    >
                                        {COUNTRY_OPTIONS.map(c => (
                                            <option key={c.iso3} value={c.iso3}>{c.name}</option>
                                        ))}
                                    </select>
                                </label>

                                <div className="ws-vm-field">
                                    <span className="ws-vm-field-label">
                                        Hardware from
                                        <span className="ws-vm-field-note">each origin can add export-control friction</span>
                                    </span>
                                    <PayloadOrigins
                                        selected={venture.payloadOriginIsos}
                                        onToggle={toggleOrigin}
                                        options={COUNTRY_OPTIONS}
                                    />
                                </div>
                            </div>

                            <div className="ws-vm-result">
                                <VentureMemo input={venture} onSwap={applySwap} />
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </FloatingWindow>
    );
}

/** A small country flag from the ISO3 · uses the shared flagcdn idiom. */
function OriginFlag({ iso3 }: { iso3: string }) {
    const iso2 = resolveByISO3(iso3)?.iso2.toLowerCase();
    if (!iso2) return <span className="ws-vm-flag ws-vm-flag-blank" aria-hidden />;
    return (
        <img
            className="ws-vm-flag"
            src={`https://flagcdn.com/w20/${iso2}.png`}
            srcSet={`https://flagcdn.com/w40/${iso2}.png 2x`}
            alt=""
            loading="lazy"
            decoding="async"
        />
    );
}

/**
 * Payload-origin picker · a searchable multi-select. Selected origins show
 * as removable flag + name chips; a typeahead adds more by name. Replaces the
 * old wall of 100+ raw ISO codes, which had no search and no country names.
 */
function PayloadOrigins({
    selected, onToggle, options,
}: {
    selected: string[];
    onToggle: (iso: string) => void;
    options: { iso3: string; name: string }[];
}) {
    const [q, setQ] = useState('');
    const sel = new Set(selected);
    const selectedOpts = options.filter(o => sel.has(o.iso3));
    const ql = q.trim().toLowerCase();
    const matches = ql
        ? options
            .filter(o => !sel.has(o.iso3) && (o.name.toLowerCase().includes(ql) || o.iso3.toLowerCase().includes(ql)))
            .slice(0, 7)
        : [];
    return (
        <div className="ws-vm-origins2">
            {selectedOpts.length > 0 ? (
                <div className="ws-vm-origin-chips">
                    {selectedOpts.map(o => (
                        <button
                            key={o.iso3}
                            type="button"
                            className="ws-vm-origin-chip"
                            onClick={() => onToggle(o.iso3)}
                            title={`Remove ${o.name}`}
                        >
                            <OriginFlag iso3={o.iso3} />
                            <span className="ws-vm-origin-chip-name">{o.name}</span>
                            <span className="ws-vm-origin-x" aria-hidden>✕</span>
                        </button>
                    ))}
                </div>
            ) : (
                <p className="ws-vm-origin-empty">No foreign hardware origins. Domestic build only.</p>
            )}
            <div className="ws-vm-origin-add">
                <input
                    className="ws-vm-origin-input"
                    type="text"
                    value={q}
                    onChange={e => setQ(e.target.value)}
                    placeholder="Add a country…"
                    aria-label="Search for a country to add as a hardware origin"
                />
                {matches.length > 0 && (
                    <div className="ws-vm-origin-menu">
                        {matches.map(o => (
                            <button
                                key={o.iso3}
                                type="button"
                                className="ws-vm-origin-opt"
                                onClick={() => { onToggle(o.iso3); setQ(''); }}
                            >
                                <OriginFlag iso3={o.iso3} />
                                <span>{o.name}</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
