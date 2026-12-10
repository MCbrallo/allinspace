'use client';

import { useState, useEffect, useRef, useMemo, type ReactNode } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useCountryDossier } from '@/lib/useCountryDossier';
import { countedLaunchSites } from '@/lib/launchSites';
import { useWorkspace } from './workspaceStore';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { getSpaceProfile } from '@/lib/spaceEnvironmentData';
import { getRealTemporalHistory } from '@/lib/temporalTrends';
import { openPrintableDossier } from '@/lib/dossierPdf';
import { regionalAverages, worldAverages, kpisOf, kpiSourceTitle } from '@/lib/regionalStats';
import { groundStationsFor } from '@/lib/groundStations';
import { budgetFor, TIER_LABEL, TIER_COLOR, fmtBudget } from '@/lib/budgetData';
import { companiesForCountry, sectorBreakdown } from '@/lib/companiesByCountry';
import { findTreatyByDossierKey } from '@/lib/treaties';
import ReachCell from './ReachCell';
import ProgrammeDossier from './ProgrammeDossier';
import {
    DemographicsLayoutV2,
    SocietyLayoutV2,
    InformationLayoutV2,
    MediaLayoutV2,
    SocietyMergedLayoutV2,
} from './ProfileTabLayouts';
import {
    SpaceEconomyLayoutV2,
    TrajectoryLayoutV2,
    SectorMixLayoutV2,
    CompaniesLayoutV2,
    InfrastructureLayoutV2,
    EoRelevanceLayoutV2,
} from './EconomyIndustryTabLayouts';
import { SummaryLayoutV2 } from './SummaryTabLayout';
import { CapabilityCardGrid } from './CapabilityCardGrid';
import { IndustryCardGrid } from './IndustryCardGrid';
import { EconomyCardGrid } from './EconomyCardGrid';
import { ActivityCardGrid } from './ActivityCardGrid';
import { ContextCardGrid } from './ContextCardGrid';
import { SourcesTabView } from './SourcesTabView';

/**
 * Country dossier · a tabbed intelligence file.
 *  Overview · Space · Comms · Live · Sources
 * Compact, often two-column / visual layouts keep scrolling minimal.
 */

/* ── helpers ─────────────────────────────────────────────────── */
const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

/** Render a tier slug like 'tier3_emerging' or 'tier 3 emerging' as a
 *  proper rating string: 'Tier 3 · Emerging'. Used by the capability
 *  hero so the rating reads as Moody's / S&P, not as a raw enum. */
function tierLabel(raw: string): string {
    const m = raw.match(/tier\s*[_]?\s*(\d)\s*[_\s]?(.*)$/i);
    if (!m) return titleCase(raw);
    const rank = m[1];
    const rest = m[2].trim();
    if (!rest) return `Tier ${rank}`;
    return `Tier ${rank} · ${titleCase(rest)}`;
}

/** Render any underscored qualitative slug as a clean Title Case
 *  string ('strong_support' → 'Strong Support'). Used by hero displays
 *  that show a status string in plain ink alongside a coloured glyph. */
function statusLabel(raw: string): string {
    return titleCase(raw);
}

function fmtCompact(n?: number | null): string {
    if (n == null) return ' · ';
    if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
    return String(n);
}

/** Status colour for a qualitative level · returns deep heritage
 *  tones tuned to the editorial palette (TONE_COLOR.emerald / .amber /
 *  .rose / .slate) so glyphs and rating text read as one consistent
 *  visual language across the dossier. */
function ledColor(level: string): string {
    const l = level.toLowerCase();
    if (/high|free|leading|tier 1|top|good/.test(l)) return '#1B5E3F';        // forest
    if (/moderate|medium|tier 2|advanced|satisfactory|emerging/.test(l)) return '#8B4F1A'; // sienna
    if (/low|difficult|tier 3|very_serious|problematic|not/.test(l)) return '#7E2240';    // wine
    return '#475467';                                                                       // graphite
}
/* ── module-level fetch caches ────────────────────────────────── */
/* All caches outlive component remounts so switching country / tab does not
   re-fetch payloads that don't change per country. SATCAT is shared via
   src/lib/satcatHelpers.ts so the satellite detail card pulls from the
   same in-memory cache. */
// fetchTleByNorad lives in satSpotlight.ts now (shared with SatellitesPanel + store).
// The Activity tab's live feeds (launches / satcat / news) now live in
// ActivityCardGrid; the launch-territory mapping + news-term expansion
// it uses are in @/lib/launchTerritories and @/lib/countrySpaceTerms.

/* ── row atoms ───────────────────────────────────────────────── */

/** Collapsible section · used to organise the country panel into stacked,
 * independently expandable blocks. Body is lazy-mounted on first expand and
 * then kept in the tree (hidden via CSS) so heavy children keep their state. */
function Section({
    title, children, defaultOpen = false,
}: { title: string; children: ReactNode; defaultOpen?: boolean }) {
    const [open, setOpen] = useState(defaultOpen);
    const [hasOpened, setHasOpened] = useState(defaultOpen);
    const toggle = () => {
        setOpen(o => {
            const next = !o;
            if (next) setHasOpened(true);
            return next;
        });
    };
    return (
        <section className="ev-section" data-open={open ? 'true' : undefined}>
            <button type="button" className="ev-section-head" onClick={toggle} aria-expanded={open}>
                <span className="ev-section-chev"><SectionChev /></span>
                <span className="ev-section-title">{title}</span>
            </button>
            {hasOpened && (
                <div className="ev-section-body" style={{ display: open ? 'block' : 'none' }}>
                    {children}
                </div>
            )}
        </section>
    );
}

function SectionChev() {
    return (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M6 9l6 6 6-6" />
        </svg>
    );
}


// Note · the legacy <Txt/>, <Led/>, <Arr/> and <Src/> row primitives that
// once powered the universal collapsible sections were retired in the
// Phase 3 redesign · every sub-tab now renders through a bespoke layout
// (DemographicsLayout, TechnicalLayout, etc.) that composes <DossierNote/>
// + <SectionHeader/> directly. Kept removed so nothing accidentally
// brings the old key/value row style back into the new dossier.

/* ── Visual components ───────────────────────────────────────── */

/** Three-dimension trust meter · low / moderate / high → 1–3 segments. */
function TrustBars({ trust }: { trust: any }) {
    if (!trust) return null;
    const dims: [string, string][] = [
        ['Institutional', trust.institutional_trust],
        ['Science', trust.science_trust],
        ['Media', trust.media_trust],
    ];
    const lvl = (v: string) => (v === 'high' ? 3 : v === 'moderate' ? 2 : v === 'low' ? 1 : 0);
    return (
        <div className="ev-trust">
            {dims.map(([l, v]) => (
                <div key={l} className="ev-trust-row">
                    <span className="ev-trust-l">{l}</span>
                    <span className="ev-trust-segs">
                        {[1, 2, 3].map(i => (
                            <i key={i} style={{ background: v && i <= lvl(v) ? ledColor(v) : 'var(--line)' }} />
                        ))}
                    </span>
                    <span className="ev-trust-v">{v ? titleCase(v) : ' · '}</span>
                </div>
            ))}
        </div>
    );
}

// Note · the legacy CH_LABELS + ChannelRank pair (a ranked bar list
// of best-suited comms channels) was replaced by InformationLayout
// and the bespoke Media sub-tab · removed
// to keep the surface honest about what's actually rendered.

/* The live-news block (timeAgo + CountryNews) moved into
 * ActivityCardGrid as part of the v4 card-grid redesign · the dossier's
 * Activity tab now renders ActivityCardGrid directly. */

/** Refined SVG icons, replacing the text glyphs in card actions. */
const IconInfo = ({ className }: { className?: string }) => (
    <svg className={className} width="13" height="13" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="12" cy="12" r="9.5" />
        <path d="M12 16v-5M12 8.5v.01" />
    </svg>
);
const IconExt = ({ className }: { className?: string }) => (
    <svg className={className} width="12" height="12" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M14 3h7v7M21 3l-9 9M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5" />
    </svg>
);
const IconChev = ({ className }: { className?: string }) => (
    <svg className={className} width="11" height="11" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M6 9l6 6 6-6" />
    </svg>
);


/**
 * Fetch the live TLE catalogue, match the chosen NORAD IDs, and build the
 * globe overlay · a marker per satellite and an orbit path for a sample
 * (orbit drawing is capped, so a giant constellation stays renderable).
 */
/**
 * Curated palette of distinguishable hues. When the spotlight holds a
 * small set (≤ 12 satellites · the typical compare scenario), each entry
 * gets its own colour so overlapping orbits and markers can be told
 * apart at a glance. Larger sets fall back to the orbit-class colour
 * since a cloud of 200 random colours would be visual chaos.
 */
// buildSatSpotlight + SPOTLIGHT_PALETTE live in satSpotlight.ts now (shared
// with SatellitesPanel + workspaceStore). Re-export keeps the public surface
// stable so any external consumer keeps working.
export { buildSatSpotlight, SPOTLIGHT_PALETTE } from './satSpotlight';

/* SatcatBlock + SatInfoPanel + ORBIT_CLASSES removed in the v4 Activity
 * redesign · the on-orbit fleet now renders as the temporal launch-year
 * history inside ActivityCardGrid (the rich SATCAT browser lives in the
 * Industry tab). */

/* ── ground stations (curated, by country) · with a map overlay ── */
function GroundStationsBlock({ iso3 }: { iso3: string }) {
    const { setSpotlight, spotlight } = useWorkspace();
    const [sel, setSel] = useState<Set<number>>(() => new Set());
    const [info, setInfo] = useState<number | null>(null);
    const [listOpen, setListOpen] = useState(true);
    useEffect(() => { setSel(new Set()); setInfo(null); setListOpen(true); }, [iso3]);

    const stations = groundStationsFor(iso3);
    if (stations.length === 0) {
        return <p className="ev-empty">No ground stations curated for this country yet.</p>;
    }
    const name = resolveByISO3(iso3)?.name ?? iso3;
    const toggle = (i: number) => setSel(o => {
        const n = new Set(o); if (n.has(i)) n.delete(i); else n.add(i); return n;
    });
    const allOn = stations.every((_, i) => sel.has(i));

    // Three states: nothing on map → "Show". Overlay from this country and a
    // selection → "Update". Overlay but no selection → "Remove".
    const onMap = spotlight?.kind === 'stations' && spotlight.sourceIso3 === iso3;
    const mode: 'show' | 'update' | 'remove' =
        onMap && sel.size === 0 ? 'remove' : onMap ? 'update' : 'show';

    const handleClick = () => {
        if (mode === 'remove') { setSpotlight(null); return; }
        const picked = stations
            .filter((_, i) => sel.has(i))
            .filter(s => s.lat != null && s.lng != null)
            .map(s => ({
                name: s.name, operator: s.operator,
                lat: s.lat as number, lng: s.lng as number,
                location: s.location, bands: s.bands,
                sourceLabel: s.source?.label, sourceUrl: s.source?.url,
            }));
        if (!picked.length) return;
        setSpotlight({
            label: `${name} · ${picked.length} ground station${picked.length > 1 ? 's' : ''}`,
            sats: [], orbits: [], stations: picked,
            sourceIso3: iso3, kind: 'stations',
        });
    };

    const btnLabel = mode === 'remove' ? 'Remove from map'
        : mode === 'update' ? `Update on map · ${sel.size}`
        : `Show on map${sel.size ? ` · ${sel.size}` : ''}`;

    return (
        <div className="ev-gs">
            <div className="ev-gs-head">
                <button className="ev-gs-toggle" onClick={() => setListOpen(o => !o)}
                    aria-expanded={listOpen}>
                    <IconChev className="ev-gs-chev" />
                    <label className="ev-gs-all" onClick={e => e.stopPropagation()}>
                        <input
                            type="checkbox" checked={allOn}
                            ref={el => { if (el) el.indeterminate = !allOn && sel.size > 0; }}
                            onChange={e => setSel(e.target.checked ? new Set(stations.map((_, i) => i)) : new Set())}
                        />
                    </label>
                    <span className="ev-gs-title">
                        {stations.length} principal ground station{stations.length > 1 ? 's' : ''}
                    </span>
                </button>
                <button className="ev-spot-btn" data-mode={mode}
                    disabled={mode === 'show' && !sel.size} onClick={handleClick}>
                    {btnLabel}
                </button>
            </div>
            {listOpen && (
                <div className="ev-gs-list">
                    {stations.map((s, i) => {
                        const open = info === i;
                        const coordsKnown = s.lat != null && s.lng != null;
                        return (
                            <div key={i} className="ev-gs-row" data-open={open ? 'true' : undefined}>
                                <div className="ev-gs-main">
                                    <label className="ev-gs-pick">
                                        <input type="checkbox" checked={sel.has(i)} onChange={() => toggle(i)} />
                                    </label>
                                    <div className="ev-gs-body">
                                        <div className="ev-gs-name">{s.name}</div>
                                        <div className="ev-gs-sub">
                                            <span className="ev-gs-op">{s.operator}</span>
                                            <span className="ev-gs-dot">·</span>
                                            <span className="ev-gs-loc">{s.location}</span>
                                        </div>
                                    </div>
                                    <button
                                        className="ev-icon-btn" title="More information"
                                        data-on={open ? 'true' : undefined}
                                        onClick={() => setInfo(open ? null : i)}
                                        aria-label="More information"
                                    ><IconInfo /></button>
                                    <a className="ev-icon-btn" href={s.source.url}
                                        target="_blank" rel="noopener noreferrer"
                                        title="Open the source"
                                        aria-label="Open the source"
                                    ><IconExt /></a>
                                </div>
                                {open && (
                                    <div className="ev-info-panel">
                                        <div className="ev-info-grid">
                                            <div className="ev-info-row">
                                                <span className="ev-info-k">Operator</span>
                                                <span className="ev-info-v">{s.operator}</span>
                                            </div>
                                            <div className="ev-info-row">
                                                <span className="ev-info-k">Location</span>
                                                <span className="ev-info-v">{s.location}</span>
                                            </div>
                                            {s.bands && (
                                                <div className="ev-info-row ev-info-row-wide">
                                                    <span className="ev-info-k">Bands / role</span>
                                                    <span className="ev-info-v">{s.bands}</span>
                                                </div>
                                            )}
                                            {coordsKnown && (
                                                <div className="ev-info-row">
                                                    <span className="ev-info-k">Coordinates</span>
                                                    <span className="ev-info-v">
                                                        {(s.lat as number).toFixed(4)}°, {(s.lng as number).toFixed(4)}°
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="ev-info-links">
                                            <a href={s.source.url} target="_blank" rel="noopener noreferrer">
                                                {s.source.label}
                                            </a>
                                            {coordsKnown && (
                                                <a href={`https://www.google.com/maps/@${s.lat},${s.lng},14z`}
                                                    target="_blank" rel="noopener noreferrer">Open on Google Maps</a>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

/* ── space economy (curated annual budget) ────────────────────── */

const TREND_LABEL: Record<'rising' | 'stable' | 'falling', string> = {
    rising: 'Rising', stable: 'Stable', falling: 'Falling',
};
const TREND_ARROW: Record<'rising' | 'stable' | 'falling', string> = {
    rising: '▲', stable: '→', falling: '▼',
};
const TREND_COLOR: Record<'rising' | 'stable' | 'falling', string> = {
    rising: '#1E9E5A', stable: '#98A0AF', falling: '#C2502E',
};
const BUDGET_CONF_LABEL: Record<'high' | 'medium' | 'low', string> = {
    high: 'High confidence', medium: 'Medium confidence', low: 'Low confidence',
};

/**
 * Annual government space spending for the country, sourced from
 * `src/lib/budgetData.ts`. Layered across three tiers (curated
 * leading spenders, OECD GBARD civil R&D, Wikidata budget
 * statements). Countries with no entry across any tier render an
 * explicit honest gap rather than a fabricated figure.
 */
function SpaceEconomyBlock({ iso3 }: { iso3: string }) {
    const b = budgetFor(iso3);
    if (!b) {
        return (
            <div className="ev-empty">
                No published annual space budget on record for this country.
                The dataset layers curated leading spenders, OECD civil
                R&D allocations and Wikidata budget statements (see
                <em> Budgets</em> mode).
            </div>
        );
    }
    return (
        <div className="ev-econ">
            {/* Visual confidence cue · the tier chip dims and gains a
              * trailing asterisk when the figure is medium or low
              * confidence, so a "Leading spender" derived from an
              * estimate reads as something different from a "Leading
              * spender" with a sourced agency budget. Tooltip exposes
              * the reasoning. */}
            {(() => {
                const isOecd = b.source.label.startsWith('OECD GBARD');
                const confAlpha = b.confidence === 'high' ? 1 : b.confidence === 'medium' ? 0.72 : 0.5;
                const confSuffix = b.confidence === 'high' ? '' : '*';
                const confTip = b.confidence === 'high'
                    ? 'Sourced from official agency budget or comparable primary report.'
                    : b.confidence === 'medium'
                        ? 'Medium confidence. Figure is derived from an estimate or a partial measure (see note below).'
                        : 'Low confidence. Figure carries a wider margin (see note below).';
                return (
                    <div className="ev-econ-hero">
                        <div className="ev-econ-amount">
                            <span className="ev-econ-n">{fmtBudget(b.budgetUsd)}</span>
                            <span className="ev-econ-l">
                                {isOecd ? 'civil R&D allocation' : 'annual budget'}<br />{b.year}
                            </span>
                        </div>
                        <div className="ev-econ-meta">
                            <span className="ev-econ-tier"
                                style={{ background: TIER_COLOR[b.tier], opacity: confAlpha }}
                                title={confTip}>
                                {TIER_LABEL[b.tier]}{confSuffix}
                            </span>
                            <span className="ev-econ-trend"
                                style={{ color: TREND_COLOR[b.trend] }}>
                                {TREND_ARROW[b.trend]} {TREND_LABEL[b.trend]}
                            </span>
                        </div>
                    </div>
                );
            })()}
            <div className="ev-econ-grid">
                <div className="ev-econ-row">
                    <span className="ev-econ-k">Share of GDP</span>
                    {/* OECD fallback entries carry pctGdp: 0 because GBARD
                      * does not derive a GDP share. Render an em dash
                      * rather than a misleading "0.000%". */}
                    <span className="ev-econ-v">
                        {b.pctGdp > 0 ? `${b.pctGdp.toFixed(b.pctGdp < 0.1 ? 3 : 2)}%` : '—'}
                    </span>
                </div>
                <div className="ev-econ-row">
                    <span className="ev-econ-k">Agency / scope</span>
                    {/* OECD GBARD is funder side, not agency specific. */}
                    <span className="ev-econ-v">{b.agency || '—'}</span>
                </div>
                <div className="ev-econ-row">
                    <span className="ev-econ-k">Confidence</span>
                    <span className="ev-econ-v">{BUDGET_CONF_LABEL[b.confidence]}</span>
                </div>
            </div>
            <p className="ev-econ-note">{b.note}</p>
            <a className="ev-econ-src" href={b.source.url}
                target="_blank" rel="noopener noreferrer">
                {b.source.label} ↗
            </a>
        </div>
    );
}

/* ── legal framework (UN treaties + Artemis + MTCR + HCOC) ──── */

const TREATY_LABELS: Record<string, { full: string; short: string }> = {
    outer_space_1967:  { full: 'Outer Space Treaty',      short: '1967' },
    rescue_1968:       { full: 'Rescue Agreement',        short: '1968' },
    liability_1972:    { full: 'Liability Convention',    short: '1972' },
    registration_1975: { full: 'Registration Convention', short: '1975' },
    moon_1979:         { full: 'Moon Agreement',          short: '1979' },
};
const STATUS_LABEL: Record<'ratified' | 'signed_only' | 'no', string> = {
    ratified: 'Ratified', signed_only: 'Signed only', no: 'Not signed',
};
const TREATY_KEYS = ['outer_space_1967','rescue_1968','liability_1972','registration_1975','moon_1979'] as const;

/** International space-law posture: UN treaties + voluntary regimes.
 *  Each row pivots to the Treaty entity ficha when the dossier key
 *  resolves to a known treaty record (all eight do today). */
function LegalFrameworkBlock({ lf }: { lf: any }) {
    const { select } = useWorkspace();
    if (!lf) {
        return <p className="ev-empty">No legal framework data on record.</p>;
    }
    const ratifiedCount = TREATY_KEYS.filter(k => lf.un_treaties[k] === 'ratified').length;
    const signedCount = TREATY_KEYS.filter(k => lf.un_treaties[k] === 'signed_only').length;

    const memberships = [
        { k: 'Artemis Accords', dossierKey: 'artemis_accords', on: lf.artemis_accords.member,
          tag: lf.artemis_accords.member
              ? (lf.artemis_accords.signed_date ? `Signed ${lf.artemis_accords.signed_date}` : 'Member')
              : 'Not a signatory',
          ord: lf.artemis_accords.member ? `#${lf.artemis_accords.order}` : null },
        { k: 'MTCR', dossierKey: 'mtcr', on: lf.mtcr.member,
          tag: lf.mtcr.member
              ? (lf.mtcr.joined_year ? `Partner since ${lf.mtcr.joined_year}` : 'Partner')
              : 'Not a partner',
          ord: null },
        { k: 'HCOC', dossierKey: 'hcoc', on: lf.hcoc.member,
          tag: lf.hcoc.member
              ? (lf.hcoc.subscribed_date ? `Subscribed ${lf.hcoc.subscribed_date}` : 'Subscribing state')
              : 'Not subscribed',
          ord: null },
    ];

    return (
        <div className="ev-legal">
            <div className="ev-legal-summary">
                <span className="ev-legal-summary-n">{ratifiedCount}<em>/5</em></span>
                <span className="ev-legal-summary-l">
                    UN space treaties ratified
                    {signedCount > 0 && <em> · {signedCount} signed only</em>}
                </span>
            </div>

            <div className="ev-legal-h">UN space treaties</div>
            <div className="ev-legal-rows">
                {TREATY_KEYS.map(k => {
                    const s = lf.un_treaties[k];
                    const rec = findTreatyByDossierKey(k);
                    return (
                        <button
                            key={k}
                            type="button"
                            className="ev-legal-row ev-legal-row-pivot"
                            data-status={s}
                            onClick={() => rec && select({ type: 'treaty', id: rec.id, name: rec.name })}
                            disabled={!rec}
                            title={rec ? `Open ${rec.name}` : undefined}
                        >
                            <span className="ev-legal-k">
                                <span className="ev-legal-name">{TREATY_LABELS[k].full}</span>
                                <span className="ev-legal-year">{TREATY_LABELS[k].short}</span>
                            </span>
                            <span className="ev-legal-v">{STATUS_LABEL[s as keyof typeof STATUS_LABEL]}</span>
                        </button>
                    );
                })}
            </div>

            <div className="ev-legal-h">Voluntary regimes</div>
            <div className="ev-legal-rows">
                {memberships.map(m => (
                    <button
                        key={m.k}
                        type="button"
                        className="ev-legal-row ev-legal-row-pivot"
                        data-status={m.on ? 'ratified' : 'no'}
                        onClick={() => {
                            const rec = findTreatyByDossierKey(m.dossierKey);
                            if (rec) select({ type: 'treaty', id: rec.id, name: rec.name });
                        }}
                        title={`Open ${m.k}`}
                    >
                        <span className="ev-legal-k">
                            <span className="ev-legal-name">{m.k}</span>
                            {m.ord && <span className="ev-legal-year">{m.ord}</span>}
                        </span>
                        <span className="ev-legal-v">{m.tag}</span>
                    </button>
                ))}
            </div>

            {lf.note && (
                <div className="ev-legal-note">{lf.note}</div>
            )}

            <div className="ev-legal-sources">
                {(lf.sources || []).map((s: any, i: number) => (
                    <a key={i} href={s.url} target="_blank" rel="noopener noreferrer">
                        {s.publisher}
                    </a>
                ))}
            </div>
        </div>
    );
}

/* ── Earth-observation relevance ─────────────────────────────── */

const EO_CONF_LABEL: Record<string, string> = {
    high: 'High confidence', moderate: 'Moderate confidence', limited: 'Limited confidence',
    exploratory: 'Exploratory',
};

/**
 * Why space matters HERE: the country's principal EO use case, the
 * hazards where satellite data is operationally relevant, and the EO
 * services the country actually consumes. Sourced from UN-SPIDER country
 * profiles + Copernicus / GMES & Africa / Sentinel Asia + national agencies.
 */
function EoRelevanceBlock({ eo }: { eo: any }) {
    if (!eo) {
        return <p className="ev-empty">No Earth-observation relevance data on record.</p>;
    }
    return (
        <div className="ev-eo">
            <div className="ev-eo-hero">
                <span className="ev-eo-headline">{eo.primary_use_case}</span>
                {eo.confidence && (
                    <span className="ev-eo-conf" data-conf={eo.confidence}>
                        {EO_CONF_LABEL[eo.confidence] || eo.confidence}
                    </span>
                )}
            </div>

            {Array.isArray(eo.recurrent_hazards) && eo.recurrent_hazards.length > 0 && (
                <>
                    <div className="ev-eo-h">Recurrent hazards</div>
                    <div className="ev-eo-chips ev-eo-chips-hazard">
                        {eo.recurrent_hazards.map((h: string, i: number) => (
                            <span key={i} className="ev-eo-chip">{h}</span>
                        ))}
                    </div>
                </>
            )}

            {Array.isArray(eo.consumed_services) && eo.consumed_services.length > 0 && (
                <>
                    <div className="ev-eo-h">Consumed EO services</div>
                    <div className="ev-eo-chips ev-eo-chips-svc">
                        {eo.consumed_services.map((s: string, i: number) => (
                            <span key={i} className="ev-eo-chip">{s}</span>
                        ))}
                    </div>
                </>
            )}

            {eo.note && <p className="ev-eo-note">{eo.note}</p>}

            {eo.source?.url && (
                <a className="ev-eo-src"
                    href={eo.source.url} target="_blank" rel="noopener noreferrer">
                    {eo.source.publisher}
                </a>
            )}
        </div>
    );
}

/* ── Launch centres (spaceports + sea-based + sub-orbital) ───── */

const KIND_LABEL: Record<string, string> = {
    orbital: 'Orbital',
    orbital_planned: 'Orbital (planned)',
    suborbital: 'Sub-orbital',
    sea_based: 'Sea-based',
    air_launch: 'Air-launch',
    retired: 'Retired',
};

/** National launch infrastructure · spaceports, sounding-rocket ranges
 *  and sea-based launch platforms. Empty roster is a verified finding. */
function LaunchCentresBlock({ lc }: { lc: any }) {
    if (!lc) return <p className="ev-empty">No launch infrastructure data on record.</p>;
    /* Counted sites only · see src/lib/launchSites.ts for what the array
     * holds beyond them. */
    const centres: any[] = countedLaunchSites(lc.centres);
    const sovereign = !!lc.sovereign_launch_capable;

    return (
        <div className="ev-launch-centres">
            <div className="ev-lc-hero">
                <div className="ev-lc-flag" data-on={sovereign ? 'true' : undefined}>
                    {sovereign
                        ? <><span className="ev-lc-tick">✓</span> Sovereign launch capability</>
                        : 'No sovereign launch capability'}
                </div>
                <span className="ev-lc-count">
                    {centres.length}<em> centre{centres.length === 1 ? '' : 's'}</em>
                </span>
            </div>

            {lc.summary && <p className="ev-lc-summary">{lc.summary}</p>}

            {centres.length > 0 && (
                <div className="ev-lc-list">
                    {centres.map((c, i) => (
                        <div key={i} className="ev-lc-card" data-kind={c.kind}>
                            <div className="ev-lc-card-head">
                                <span className="ev-lc-name">{c.name}</span>
                                <span className="ev-lc-kind" data-kind={c.kind}>
                                    {KIND_LABEL[c.kind] || c.kind}
                                </span>
                            </div>
                            <div className="ev-lc-card-sub">
                                {c.location}
                                {c.first_launch_year && (
                                    <span className="ev-lc-year"> · since {c.first_launch_year}</span>
                                )}
                            </div>
                            <div className="ev-lc-operator">{c.operator}</div>
                            {c.note && <p className="ev-lc-note">{c.note}</p>}
                            {c.source?.url && (
                                <a className="ev-lc-link" href={c.source.url}
                                    target="_blank" rel="noopener noreferrer">
                                    {c.source.label || 'Source'}
                                </a>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

/* ── National strategy (published space strategy document) ────── */

const STRATEGY_STATUS_LABEL: Record<string, string> = {
    present: 'Strategy published',
    embedded: 'Embedded in broader plan',
    not_applicable: 'No national strategy',
};

/**
 * The country's published national space strategy / policy document.
 * Three honest states: present (standalone doc), embedded (inside a
 * broader S&T or defence plan), or not_applicable (no programme).
 */
function NationalStrategyBlock({ ns }: { ns: any }) {
    if (!ns) return <p className="ev-empty">No national strategy data on record.</p>;
    const status = ns.status as string;

    return (
        <div className="ev-strat">
            <div className="ev-strat-status" data-status={status}>
                {STRATEGY_STATUS_LABEL[status] || status}
            </div>

            {ns.document_title && (
                <div className="ev-strat-doc">
                    <span className="ev-strat-title">{ns.document_title}</span>
                    <div className="ev-strat-meta">
                        {ns.publication_year && (
                            <span className="ev-strat-year">{ns.publication_year}</span>
                        )}
                        {ns.next_review && (
                            <span className="ev-strat-review">
                                Next review {ns.next_review}
                            </span>
                        )}
                    </div>
                </div>
            )}

            {ns.summary_one_line && (
                <p className="ev-strat-summary">{ns.summary_one_line}</p>
            )}

            {ns.note && (
                <p className="ev-strat-note">{ns.note}</p>
            )}

            <div className="ev-media-foot">
                {ns.url && (
                    <a className="ev-strat-link"
                        href={ns.url} target="_blank" rel="noopener noreferrer">
                        Open document
                    </a>
                )}
                {ns.confidence && (
                    <span className="ev-media-conf" data-conf={ns.confidence}>
                        {EO_CONF_LABEL[ns.confidence] || ns.confidence}
                    </span>
                )}
                {(((ns as any).valid_until) || ((ns as any).as_of)) && (
                    <span className="ev-media-conf">
                        {(ns as any).valid_until ? `Covers through ${(ns as any).valid_until}` : ''}
                        {(ns as any).valid_until && (ns as any).as_of ? ' · ' : ''}
                        {(ns as any).as_of ? `reviewed ${(ns as any).as_of}` : ''}
                    </span>
                )}
                {(ns.sources || []).map((s: any, i: number) => (
                    <a key={i} className="ev-media-src"
                        href={s.url} target="_blank" rel="noopener noreferrer">
                        {s.publisher}
                    </a>
                ))}
            </div>
        </div>
    );
}

/* ── People (astronauts + founders / principal scientists) ────── */

/**
 * Spaceflight participants of the country's nationality + historical
 * founders of the national space programme. Sourced from agency biographies
 * and the Association of Space Explorers (ASE) directory. Countries that
 * have never put a national in space render an explicit empty state so
 * the absence reads as a verified finding rather than a missing field.
 */
function PeopleBlock({ p }: { p: any }) {
    if (!p) return <p className="ev-empty">No people data on record.</p>;
    const astros: any[] = p.astronauts || [];
    const scis: any[] = p.notable_scientists || [];

    if (astros.length === 0 && scis.length === 0) {
        return (
            <p className="ev-empty">
                No documented astronauts and no widely-recorded founder of a
                national space programme. A verified finding from official
                agency biographies and the ASE directory · not a gap.
            </p>
        );
    }

    const sorted = [...astros].sort((a, b) => a.first_flight_year - b.first_flight_year);

    return (
        <div className="ev-people">
            {astros.length > 0 && (
                <>
                    <div className="ev-people-hero">
                        <span className="ev-people-n">{astros.length}</span>
                        <span className="ev-people-l">
                            spaceflight participant{astros.length === 1 ? '' : 's'}<br />of national heritage
                        </span>
                    </div>

                    <div className="ev-people-list">
                        {sorted.map((a, i) => (
                            <div key={i} className="ev-people-row">
                                <div className="ev-people-row-top">
                                    <span className="ev-people-name">{a.name}</span>
                                    <span className="ev-people-year">{a.first_flight_year}</span>
                                </div>
                                <div className="ev-people-row-mid">
                                    <span className="ev-people-agency">{a.agency}</span>
                                    {Array.isArray(a.missions) && a.missions.length > 0 && (
                                        <span className="ev-people-missions">
                                            {a.missions.slice(0, 3).join(' · ')}
                                            {a.missions.length > 3 && ` · +${a.missions.length - 3}`}
                                        </span>
                                    )}
                                </div>
                                {a.note && <div className="ev-people-note">{a.note}</div>}
                            </div>
                        ))}
                    </div>
                </>
            )}

            {scis.length > 0 && (
                <>
                    <div className="ev-people-h">Founders and principal scientists</div>
                    <div className="ev-people-sci-list">
                        {scis.map((s, i) => (
                            <div key={i} className="ev-people-sci-row">
                                <div className="ev-people-sci-top">
                                    <span className="ev-people-sci-name">{s.name}</span>
                                    {s.years_active && (
                                        <span className="ev-people-sci-years">{s.years_active}</span>
                                    )}
                                </div>
                                <div className="ev-people-sci-role">{s.role}</div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            <div className="ev-media-foot">
                {p.confidence && (
                    <span className="ev-media-conf" data-conf={p.confidence}>
                        {EO_CONF_LABEL[p.confidence] || p.confidence}
                    </span>
                )}
                {(p.sources || []).map((s: any, i: number) => (
                    <a key={i} className="ev-media-src"
                        href={s.url} target="_blank" rel="noopener noreferrer">
                        {s.publisher}
                    </a>
                ))}
            </div>
        </div>
    );
}

/* ── Media landscape (broadcaster + papers + social + mobile) ─── */

/**
 * Country media context · the public broadcaster, the most-read newspapers,
 * the dominant social platform and mobile penetration. Tells the field team
 * who to talk to when channel_suitability recommends "broadcast TV" or
 * "social media".
 */
function MediaLandscapeBlock({ ml }: { ml: any }) {
    if (!ml) {
        return <p className="ev-empty">No media landscape data on record.</p>;
    }
    const conf = ml.confidence as string | undefined;
    const pb = ml.public_broadcaster;

    return (
        <div className="ev-media">
            {(pb || ml.mobile_penetration_pct != null) && (
                <div className="ev-media-hero">
                    {pb && (
                        <div className="ev-media-bcaster">
                            <span className="ev-media-bcaster-l">Public broadcaster</span>
                            {pb.url ? (
                                <a className="ev-media-bcaster-n" href={pb.url}
                                    target="_blank" rel="noopener noreferrer">
                                    {pb.name}
                                </a>
                            ) : (
                                <span className="ev-media-bcaster-n">{pb.name}</span>
                            )}
                            {/* A missing percentage used to render as nothing, which
                              * told the reader neither that a figure was researched
                              * and withdrawn nor that none was ever sought. */}
                            <ReachCell o={pb} className="ev-media-reach" unit="weekly reach" />
                        </div>
                    )}
                    {ml.mobile_penetration_pct != null && (
                        <div className="ev-media-mob">
                            <span className="ev-media-mob-n">{ml.mobile_penetration_pct}</span>
                            <span className="ev-media-mob-l">mobile subs<br />per 100 people</span>
                        </div>
                    )}
                </div>
            )}

            {Array.isArray(ml.top_newspapers) && ml.top_newspapers.length > 0 && (
                <>
                    <div className="ev-media-h">Top newspapers</div>
                    <div className="ev-media-papers">
                        {ml.top_newspapers.map((p: any, i: number) => (
                            <div key={i} className="ev-media-paper">
                                <span className="ev-media-paper-rank">{i + 1}</span>
                                <span className="ev-media-paper-name">{p.name}</span>
                                <ReachCell o={p} className="ev-media-paper-reach" />
                                {p.circulation != null && (
                                    <span className="ev-media-paper-circ">
                                        {p.circulation.toLocaleString('en-US')} circ.
                                    </span>
                                )}
                            </div>
                        ))}
                    </div>
                </>
            )}

            {ml.dominant_social_platform && (
                <>
                    <div className="ev-media-h">Dominant social platform</div>
                    <div className="ev-media-social">{ml.dominant_social_platform}</div>
                </>
            )}

            {ml.note && <p className="ev-media-note">{ml.note}</p>}

            <div className="ev-media-foot">
                {conf && (
                    <span className="ev-media-conf" data-conf={conf}>
                        {EO_CONF_LABEL[conf] || conf}
                    </span>
                )}
                {(ml.sources || []).map((s: any, i: number) => (
                    <a key={i} className="ev-media-src"
                        href={s.url} target="_blank" rel="noopener noreferrer">
                        {s.publisher}
                    </a>
                ))}
            </div>
        </div>
    );
}

// Note · the standalone Economy/World Bank sub-tab was retired · the
// indicators it surfaced are already exposed where the user needs them
// (Population in the dossier header, Internet in the KPI strip, GDP in
// SpaceEconomyBlock, and the 2013–2023 series in the Trajectory tab,
// which pulls from the static getRealTemporalHistory snapshot).
// The bibliographic citation to the World Bank still appears in the
// Sources tab via `WB` in dossierSources.ts. The /api/worldbank route
// itself no longer has a client caller in this file · left in place
// for future reuse rather than deleted in this commit.

/* The upcoming-launches block (fmtLaunchDate + LaunchesBlock) moved into
 * ActivityCardGrid · the launch manifest now opens from the Launch
 * cadence card, with launches attributed to the sovereign state via
 * @/lib/launchTerritories (so Kourou / GUF lands under France). */

/* ── trends chart ────────────────────────────────────────────── */
function TrendsChart({ iso3, name }: { iso3: string; name: string }) {
    const data = getRealTemporalHistory(iso3);
    if (data.length === 0) {
        return <p className="ev-empty">World Bank time-series not indexed for this territory.</p>;
    }
    return (
        <>
            <div className="ev-chart">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E6EC" />
                        <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#98A0AF' }} dy={6} />
                        <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#98A0AF' }} />
                        <Tooltip
                            contentStyle={{ background: '#fff', border: '1px solid #E3E6EC', borderRadius: 8, fontSize: 11 }}
                            labelStyle={{ color: '#98A0AF', fontWeight: 700 }}
                        />
                        <Line type="monotone" name="Internet %" dataKey="internet" stroke="#A9833C" strokeWidth={2.4} dot={false} />
                        <Line type="monotone" name="Urbanisation %" dataKey="urban" stroke="#0B1A33" strokeWidth={2} strokeDasharray="5 4" dot={false} />
                        <Line type="monotone" name="Life expectancy" dataKey="life" stroke="#1E9E5A" strokeWidth={1.6} dot={false} />
                    </LineChart>
                </ResponsiveContainer>
            </div>
            <div className="ev-legend">
                <span><i style={{ background: '#A9833C' }} />Internet %</span>
                <span><i style={{ background: '#0B1A33' }} />Urbanisation %</span>
                <span><i style={{ background: '#1E9E5A' }} />Life expectancy</span>
            </div>
            <p className="ev-foot-note">
                World Bank audited time-series (2013–2023) charting {name}’s digital,
                urban and institutional trajectory.
            </p>
        </>
    );
}

/* ── main ────────────────────────────────────────────────────── */
/**
 * Six grouped tabs that fit the compact panel without scrolling and read
 * cleanly with text labels alongside small icons. Each tab is a section
 * cluster · sub-sections live as collapsible Sections inside the body.
 *
 *   Profile     · who the country is (demographics, society, info env.)
 *   Capability  · what it can do (programme, law, posture, trust)
 *   Economy     · how much it spends and earns
 *   Industry    · companies, launch centres, ground stations, EO sites
 *   Activity    · live: satellites, upcoming launches, country news
 *   Sources     · bibliography and known data gaps
 */
const TABS = [
    'Capability',
    'Industry',
    'Economy',
    'Activity',
    'Context',
    'Sources',
] as const;
type Tab = typeof TABS[number];

/**
 * Sub-tabs per main tab.
 *
 * v4 reorg · card-grid first:
 *   The dossier moved away from sub-tab navigation. Each top tab
 *   now renders ONE card-grid landing page (3×2 or 2×2 IntelCards)
 *   and any card opens a `DetailOverlay` with the deep view. The
 *   sub-tab strip below the main tabs disappears.
 *
 *   `SUB_TABS` is preserved with a single-entry array per tab so
 *   the existing tab-handling code (setTab + reset effect + URL
 *   routing) keeps working without invasive changes. Each entry
 *   doubles as the "landing label" for that tab.
 *
 *   The former `Summary` tab is folded into `Context` as one of
 *   its cards (Briefing) · keeps the 60-second view accessible
 *   without dedicating a top tab to it.
 */
const SUB_TABS = {
    Capability: ['Overview'] as const,
    Industry:   ['Overview'] as const,
    Economy:    ['Overview'] as const,
    Activity:   ['Overview'] as const,
    Context:    ['Overview'] as const,
    Sources:    ['Overview'] as const,
} satisfies Record<Tab, readonly string[]>;

/* ── Shared sub-section primitives ────────────────────────────────
 * Used by the bespoke per-sub-tab layouts. Kept small and self
 * contained so each layout function can pick the pieces it needs.
 */

/** Editorial accent palette · deep, desaturated tones chosen so the
 *  labels read as serious heritage colour (Financial Times salmon, The
 *  Economist navy, university press print) rather than as the bright
 *  Tailwind ramp. Every tone targets roughly 30 % lightness and 50 %
 *  saturation · enough to give each section an identity without
 *  competing with the data for attention.
 *
 *  Used by SectionHeader, DossierNote label, ChipRow status pills,
 *  and the per-metric KPI tile labels (gender gap → rose, etc.). */
type NoteTone = 'sky' | 'amber' | 'emerald' | 'violet' | 'rose' | 'teal' | 'pink' | 'slate';
/* Kept only for the few places that still need a raw hex (chart strokes and
 * canvas fills, which cannot read a CSS variable). Anything that colours TEXT
 * uses data-tone instead: an inline style beats the stylesheet, so writing
 * these values onto elements made the dark theme unable to correct them, and
 * ten dossier labels sat at 1.35:1 to 2.68:1 against a 4.5:1 floor. */
const TONE_COLOR: Record<NoteTone, string> = {
    sky:     '#1F3A6B', // deep navy
    amber:   '#8B4F1A', // burnt sienna
    emerald: '#1B5E3F', // forest
    violet:  '#4A2570', // aubergine
    rose:    '#7E2240', // dark wine (the "rosa oscuro" example)
    teal:    '#14554F', // deep teal / petrol
    pink:    '#7A2A4F', // burgundy pink
    slate:   '#475467', // graphite slate
};

/** A tone-coloured uppercase section header. Labels an embedded block
 *  inside an .ev-demo container so it reads in the same visual language
 *  as the labelled prose notes. */
function SectionHeader({ label, tone }: { label: string; tone?: NoteTone }) {
    return (
        <div className="ev-demo-section-h" data-tone={tone}>
            {label}
        </div>
    );
}

/** A labelled prose block. Label is small uppercase in the tone colour;
 *  body is sans serif at 1.6 line-height. Self-suppresses on empty text
 *  so dossier gaps do not leave hollow blocks. */
function DossierNote({
    label, text, tone, italic,
}: {
    label: string;
    text?: string;
    tone?: NoteTone;
    italic?: boolean;
}) {
    if (!text || (typeof text === 'string' && text.trim() === '')) return null;
    return (
        <div className="ev-demo-note">
            <div className="ev-demo-note-l" data-tone={tone}>{label}</div>
            <p className="ev-demo-note-b" data-italic={italic || undefined}>{text}</p>
        </div>
    );
}

/* ── Profile / Demographics · bespoke sub-section layout ───────────
 * Composed for this specific data shape: one hero figure (total
 * population), one horizontal split bar (urban vs rural) that adds
 * the only chart in the sub-section, and labelled prose notes for
 * the qualitative dossier fields. Sits inside the .ev-demo scope so
 * its styling does not leak elsewhere.
 *
 * The header KPI strip already shows median age, under 25, literacy,
 * internet and gender gap, so this block focuses on the data that
 * complements them rather than repeating it.
 */
interface DemographicsLayoutData {
    population?: {
        total?: number;
        year?: number;
        urbanization_pct?: number;
        source?: {
            title?: string;
            publisher?: string;
            url?: string;
            year?: number | string;
        };
    };
}
interface DemographicsNotes {
    age_profile_note?: string;
    education_note?: string;
    urban_rural_split?: string;
    connectivity_profile?: string;
    gender_context_note?: string;
}
function DemographicsLayout({ d, dem }: { d: DemographicsLayoutData; dem: DemographicsNotes }) {
    const pop = d.population?.total;
    const popYear = d.population?.year;
    const urban = d.population?.urbanization_pct;
    const rural = urban != null ? Math.max(0, 100 - urban) : null;
    const popSource = d.population?.source;

    const notes: Array<{ label: string; text?: string; tone: NoteTone }> = [
        { label: 'Age profile',    text: dem.age_profile_note,     tone: 'sky' },
        { label: 'Education',      text: dem.education_note,       tone: 'amber' },
        { label: 'Connectivity',   text: dem.connectivity_profile, tone: 'emerald' },
        { label: 'Gender context', text: dem.gender_context_note,  tone: 'violet' },
    ];

    return (
        <div className="ev-demo">
            {pop != null && (
                <div className="ev-demo-hero">
                    <div className="ev-demo-hero-l">Total population</div>
                    <div className="ev-demo-hero-row">
                        <span className="ev-demo-hero-v">{fmtCompact(pop)}</span>
                        {popYear && <span className="ev-demo-hero-y">UN WPP {popYear}</span>}
                    </div>
                </div>
            )}

            {urban != null && rural != null && (
                <div className="ev-demo-split">
                    <div className="ev-demo-split-h">Urban / rural split</div>
                    <div className="ev-demo-bar" aria-label={`${urban.toFixed(1)}% urban, ${rural.toFixed(1)}% rural`}>
                        <div className="ev-demo-bar-urb" style={{ width: `${urban}%` }}>
                            {urban >= 18 && (
                                <span className="ev-demo-bar-l">{urban.toFixed(1)}% urban</span>
                            )}
                        </div>
                        <div className="ev-demo-bar-rur" style={{ width: `${rural}%` }}>
                            {rural >= 18 && (
                                <span className="ev-demo-bar-l">{rural.toFixed(1)}% rural</span>
                            )}
                        </div>
                    </div>
                    {dem.urban_rural_split && (
                        <p className="ev-demo-split-cap">{dem.urban_rural_split}</p>
                    )}
                </div>
            )}

            <div className="ev-demo-notes">
                {notes.map(n => (
                    <DossierNote key={n.label} label={n.label} text={n.text} tone={n.tone} />
                ))}
            </div>

            {popSource?.url && (
                <a
                    className="ev-demo-src"
                    href={popSource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    Source · {popSource.publisher || popSource.title}
                    {popSource.year ? ` · ${popSource.year}` : ''}
                    <span aria-hidden> ↗</span>
                </a>
            )}
        </div>
    );
}

/* ── Capability / Technical · tier + agency + key missions + strategy ─ */
interface TechnicalLayoutData {
    space_capability?: {
        capability_tier?: string;
        agency_name?: string;
        agency_established?: number | string;
        key_missions?: string[];
        source?: { title?: string; publisher?: string; url?: string; year?: number | string };
    };
    national_strategy?: unknown;
}
function TechnicalLayout({ d }: { d: TechnicalLayoutData }) {
    const tier = d.space_capability?.capability_tier;
    const agency = d.space_capability?.agency_name;
    const agencyYear = d.space_capability?.agency_established;
    const missions = d.space_capability?.key_missions;
    const source = d.space_capability?.source;
    const tierColor = tier ? ledColor(tier) : undefined;

    return (
        <div className="ev-demo">
            {tier && (
                <div className="ev-demo-hero">
                    <div className="ev-demo-hero-l">Capability tier</div>
                    <div className="ev-demo-hero-row">
                        {/* Glyph carries the rating colour, text picks
                            up the same hue · together they read as a
                            single rating mark, not as a label plus a
                            random highlight. ledColor() returns the
                            deep heritage tone (forest / sienna / wine)
                            tuned by the editorial palette. */}
                        {tierColor && (
                            <i
                                className="ev-demo-tier-glyph"
                                style={{ background: tierColor }}
                                aria-hidden
                            />
                        )}
                        <span
                            className="ev-demo-hero-v"
                            style={tierColor ? { color: tierColor } : undefined}
                        >
                            {tierLabel(tier)}
                        </span>
                    </div>
                </div>
            )}

            {agency && (
                <DossierNote
                    label="Agency"
                    tone="sky"
                    text={`${agency}${agencyYear ? ` (est. ${agencyYear})` : ''}`}
                />
            )}

            {missions && missions.length > 0 && (
                <div className="ev-demo-note">
                    <div className="ev-demo-note-l" data-tone="emerald">Key missions</div>
                    <ul className="ev-demo-list">
                        {missions.map((m, i) => <li key={i}>{m}</li>)}
                    </ul>
                </div>
            )}

            {d.national_strategy != null && (
                <>
                    <SectionHeader label="National strategy" tone="violet" />
                    {/* The existing NationalStrategyBlock keeps its own
                        rich internal layout · we only wrap it with a
                        coloured header to match the new visual language. */}
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    <NationalStrategyBlock ns={d.national_strategy as any} />
                </>
            )}

            {source?.url && (
                <a className="ev-demo-src" href={source.url} target="_blank" rel="noopener noreferrer">
                    Source · {source.publisher || source.title}
                    {source.year ? ` · ${source.year}` : ''}
                    <span aria-hidden> ↗</span>
                </a>
            )}
        </div>
    );
}

/* ── Profile / Society · official + spoken languages, communities ── */
interface SocietyLayoutData {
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
function SocietyLayout({ d }: { d: SocietyLayoutData }) {
    const official = d.languages?.official ?? [];
    const major = d.languages?.major_spoken ?? [];
    const complexity = d.languages?.delivery_complexity;
    const langSource = d.languages?.source ?? d.communities?.sources?.[0];
    return (
        <div className="ev-demo">
            {official.length > 0 && (
                <div className="ev-demo-hero">
                    <div className="ev-demo-hero-l">Official languages</div>
                    <div className="ev-demo-chips">
                        {official.map(l => (
                            <span key={l} className="ev-demo-chip">{l}</span>
                        ))}
                    </div>
                    {complexity && (
                        <div className="ev-demo-hero-y">
                            Delivery complexity · <strong>{complexity.replace(/_/g, ' ')}</strong>
                        </div>
                    )}
                </div>
            )}

            {major.length > 0 && (
                <div className="ev-demo-note">
                    <div className="ev-demo-note-l" data-tone="teal">Major spoken</div>
                    <p className="ev-demo-note-b">{major.join(' · ')}</p>
                </div>
            )}

            <div className="ev-demo-notes">
                <DossierNote label="Diversity" text={d.languages?.diversity_note} tone="violet" />
                <DossierNote label="Minorities" text={d.communities?.minorities_note} tone="amber" />
                <DossierNote label="Indigenous" text={d.communities?.indigenous_note} tone="emerald" />
                <DossierNote label="Summary" text={d.communities?.summary} tone="slate" italic />
            </div>

            {langSource?.url && (
                <a className="ev-demo-src" href={langSource.url} target="_blank" rel="noopener noreferrer">
                    Source · {langSource.publisher || langSource.title}
                    {langSource.year ? ` · ${langSource.year}` : ''}
                    <span aria-hidden> ↗</span>
                </a>
            )}
        </div>
    );
}

/* ── Profile / Information · press freedom, restrictions ─────────── */
interface InformationLayoutData {
    communication_environment?: {
        press_freedom_tier?: string;
        internet_freedom?: string;
        digital_restrictions_note?: string;
        broadcast_environment_note?: string;
        press_freedom_blank_reason?: string;
    };
}
function InformationLayout({ d, pressScore }: { d: InformationLayoutData; pressScore?: number }) {
    const tier = d.communication_environment?.press_freedom_tier;
    const netf = d.communication_environment?.internet_freedom;
    const restrictions = d.communication_environment?.digital_restrictions_note;
    const broadcast = d.communication_environment?.broadcast_environment_note;

    return (
        <div className="ev-demo">
            {pressScore != null && (
                <div className="ev-demo-hero">
                    <div className="ev-demo-hero-l">Press freedom · RSF</div>
                    <div className="ev-demo-hero-row">
                        <span className="ev-demo-hero-v">{pressScore}</span>
                        <span className="ev-demo-hero-unit">/ 100</span>
                    </div>
                    <div className="ev-demo-bar ev-demo-bar-thin">
                        <div className="ev-demo-bar-urb" style={{ width: `${pressScore}%` }} />
                        <div className="ev-demo-bar-rur" style={{ width: `${100 - pressScore}%` }} />
                    </div>
                </div>
            )}
            {/* Thirty dossiers have no score and this block simply vanished
                for them, so the panel looked identical to one where the
                figure had been forgotten. Every one of the thirty was
                checked against the ingested RSF file: RSF
                ranks 180 entities and none of the thirty is among them, and
                our ingest dropped nobody it does rank. The absence is a
                fact about RSF's coverage, so the panel states it. */}
            {pressScore == null && d.communication_environment?.press_freedom_blank_reason && (
                <div className="ev-demo-hero ev-demo-hero-absent">
                    <div className="ev-demo-hero-l">Press freedom · RSF</div>
                    <div className="ev-demo-hero-row">
                        <span className="ev-demo-hero-unit">Not ranked by RSF</span>
                    </div>
                    <p className="ev-demo-hero-why">
                        {d.communication_environment.press_freedom_blank_reason}
                    </p>
                </div>
            )}

            <div className="ev-demo-chips ev-demo-chips-row">
                {tier && <ChipRow label="Press tier" value={tier} tone="rose" />}
                {netf && <ChipRow label="Net freedom" value={netf} tone="amber" />}
            </div>

            <div className="ev-demo-notes">
                <DossierNote label="Digital restrictions" text={restrictions} tone="rose" />
                <DossierNote label="Broadcast environment" text={broadcast} tone="amber" />
            </div>
        </div>
    );
}

/** Two-cell row · "Press tier · NOT FREE" rendered as a small inline
 *  chip with the legacy ledColor palette so the user instantly sees
 *  whether a status is good / amber / bad. */
function ChipRow({ label, value, tone }: { label: string; value: string; tone: NoteTone }) {
    return (
        <div className="ev-demo-chiprow">
            <span className="ev-demo-chiprow-l">{label}</span>
            <span className="ev-demo-chiprow-v" data-tone={tone}>
                {value.replace(/_/g, ' ')}
            </span>
        </div>
    );
}

/* ── Capability / Posture · public support + trust + culture ─────── */
interface PostureLayoutData {
    space_support?: {
        support_level_estimate?: string;
        survey_headline?: string;
        proxy_note?: string;
        communication_implication?: string;
        sources?: Array<{ title?: string; publisher?: string; url?: string; year?: number | string }>;
    };
    trust?: {
        institutional_trust?: string;
        science_trust?: string;
        media_trust?: string;
        key_findings?: string[];
        implications_note?: string;
        survey_source?: { title?: string; publisher?: string; url?: string; year?: number | string };
    };
    space_culture?: {
        institutional_note?: string;
        summary?: string;
        sources?: Array<{ title?: string; publisher?: string; url?: string; year?: number | string }>;
    };
}
function PostureLayout({ d, enrich }: { d: PostureLayoutData; enrich: Array<{ title: string; description: string }> }) {
    const support = d.space_support?.support_level_estimate;
    const headline = d.space_support?.survey_headline;
    const proxy = d.space_support?.proxy_note;
    const implication = d.space_support?.communication_implication;
    const trust = d.trust;
    const culture = d.space_culture;
    const source = d.space_support?.sources?.[0] || trust?.survey_source || culture?.sources?.[0];
    return (
        <div className="ev-demo">
            {support && (
                <div className="ev-demo-hero">
                    <div className="ev-demo-hero-l">Public support</div>
                    <div className="ev-demo-hero-row">
                        {/* Mirror the capability tier hero · glyph and
                            text share the ledColor heritage tone so the
                            rating block reads as one mark. */}
                        <i
                            className="ev-demo-tier-glyph"
                            style={{ background: ledColor(support) }}
                            aria-hidden
                        />
                        <span
                            className="ev-demo-hero-v"
                            style={{ color: ledColor(support) }}
                        >
                            {statusLabel(support)}
                        </span>
                    </div>
                </div>
            )}

            {trust && (
                <div className="ev-demo-split">
                    <div className="ev-demo-split-h">Institutional trust</div>
                    <TrustBars trust={trust} />
                </div>
            )}

            <div className="ev-demo-notes">
                <DossierNote label="Sentiment" text={headline} tone="sky" italic />
                <DossierNote label="Cultural proxy" text={proxy} tone="violet" />
                <DossierNote label="Communication implication" text={implication} tone="amber" />
                <DossierNote label="Trust implications" text={trust?.implications_note} tone="teal" />
                <DossierNote label="Cultural anchor" text={culture?.institutional_note} tone="pink" />
                <DossierNote label="Culture summary" text={culture?.summary} tone="slate" italic />
                {enrich.map(e => (
                    <DossierNote key={e.title} label={e.title} text={e.description} tone="emerald" />
                ))}
            </div>

            {trust?.key_findings && trust.key_findings.length > 0 && (
                <div className="ev-demo-note">
                    <div className="ev-demo-note-l" data-tone="rose">Key findings</div>
                    <ul className="ev-demo-list">
                        {trust.key_findings.map((f, i) => <li key={i}>{f}</li>)}
                    </ul>
                </div>
            )}

            {source?.url && (
                <a className="ev-demo-src" href={source.url} target="_blank" rel="noopener noreferrer">
                    Source · {source.publisher || source.title}
                    {source.year ? ` · ${source.year}` : ''}
                    <span aria-hidden> ↗</span>
                </a>
            )}
        </div>
    );
}

/* RiskRadarLayout moved into ContextCardGrid · risks + data gaps now
 * open from the Context "Risks & data gaps" card. */

/* ── Industry block · companies catalogued in the country ──────── */
function IndustryBlock({ iso3, only, bare = false }: {
    iso3: string;
    only?: 'sector' | 'companies';
    /** Skip the legacy Section wrapper (title + collapsible chrome).
     *  Used when the host already provides the section header (e.g.
     *  inside the country card sub-tab system). */
    bare?: boolean;
}) {
    const companies = useMemo(() => companiesForCountry(iso3), [iso3]);
    const breakdown = useMemo(() => sectorBreakdown(iso3), [iso3]);

    if (companies.length === 0) {
        const emptyMsg = (
            <p className="ev-empty">
                No catalogued aerospace companies for this country. The ecosystem
                dataset is curated and biased toward leading and major space
                economies; expansion is planned.
            </p>
        );
        return bare ? emptyMsg : <Section title="Aerospace industry" defaultOpen>{emptyMsg}</Section>;
    }

    const showSector = !only || only === 'sector';
    const showCompanies = !only || only === 'companies';

    const wrap = (title: string, body: ReactNode) =>
        bare ? body : <Section title={title} defaultOpen>{body}</Section>;

    return (
        <>
            {showSector && wrap('Sector mix', (
                <div className="ev-indu-mix">
                    {breakdown.map(b => (
                        <span key={b.sector.id} className="ev-indu-chip" style={{
                            background: `${b.sector.color}1A`,
                            borderColor: `${b.sector.color}55`,
                            color: b.sector.color,
                        }}>
                            <span className="ev-indu-chip-dot" style={{ background: b.sector.color }} />
                            {b.sector.label}
                            <span className="ev-indu-chip-n">{b.count}</span>
                        </span>
                    ))}
                </div>
            ))}

            {showCompanies && wrap(`Companies · ${companies.length}`, (
                <ul className="ev-indu-list">
                    {companies.map(c => {
                        const sec = breakdown.find(b => b.sector.id === c.sectorId)?.sector;
                        return (
                            <li key={c.id} className="ev-indu-row">
                                <span className="ev-indu-row-bar" style={{ background: sec?.color ?? '#9794A8' }} />
                                <div className="ev-indu-row-main">
                                    <div className="ev-indu-row-top">
                                        <a
                                            className="ev-indu-row-name"
                                            href={c.websiteUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            {c.name}
                                        </a>
                                        {c.foundedYear ? (
                                            <span className="ev-indu-row-year">{c.foundedYear}</span>
                                        ) : null}
                                    </div>
                                    <div className="ev-indu-row-meta">
                                        {sec && <span style={{ color: sec.color }}>{sec.label}</span>}
                                        {c.locationName && <span className="ev-indu-row-loc">{c.locationName}</span>}
                                        {c.employeeRange && <span className="ev-indu-row-emp">{c.employeeRange}</span>}
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            ))}
        </>
    );
}

export default function CountryDetail({
    iso3, name, initialTab, initialSubTab, initialCard,
}: {
    iso3: string;
    name: string;
    /** One-shot route hints set by CountryCompact when the user clicks
     *  a bento tile · the modal opens straight on that category. The
     *  parent (DetailPanel) consumes these from rightPanel.pendingTab /
     *  rightPanel.pendingSubTab and clears them after dispatch so the
     *  next Expand returns to the default Profile tab. */
    initialTab?: string;
    initialSubTab?: string;
    /** Which card inside the landing tab to open · see PanelLayout.pendingCard. */
    initialCard?: string;
}) {
    // Payload · the full dossier is fetched per-country from
    // /api/country/[iso3] (the 4.2 MB dump is server-only) rather than
    // resolved synchronously from a bundled import. `d` is null until
    // the fetch resolves; the body renders a loading state meanwhile.
    const dFetched = useCountryDossier(iso3);
    const sp = getSpaceProfile(iso3);
    const entry = resolveByISO3(iso3);
    const region = entry?.macro_region || ' · ';
    const iso2 = entry?.iso2?.toLowerCase() || '';

    /* `expanded` = the dossier is rendered inside CountryModal. The
     * Profile subtabs render an editorial 62/38 spread in this mode,
     * and the compact bento in the small floating panel. Reading the
     * store keeps the prop in sync with whatever toggled the modal. */
    const { rightPanel } = useWorkspace();
    const expanded = !!rightPanel.wide;

    /* The Expand / Compact toggle now lives in the panel chrome
     * (PanelShell action cluster in compact mode, CountryModal action
     * cluster in expanded mode), so this component no longer needs to
     * read or write the right panel's wide flag. */

    // Initial tab/subTab honour the route hints when present, fall back
    // to the Profile default otherwise. The hints are read once on
    // mount; subsequent navigation is purely local state.
    const resolveInitialTab = (): Tab =>
        (initialTab && (TABS as readonly string[]).includes(initialTab)) ? (initialTab as Tab) : 'Capability';
    const resolveInitialSubTab = (t: Tab): string => {
        const list = SUB_TABS[t] as readonly string[];
        return initialSubTab && list.includes(initialSubTab) ? initialSubTab : list[0];
    };
    const [tab, setTab] = useState<Tab>(resolveInitialTab);
    const [subTab, setSubTab] = useState<string>(() => resolveInitialSubTab(resolveInitialTab()));
    /* Latch the card hint at mount, the way `tab` above latches its own.
     *
     * The hint cannot be read straight from the prop where it is used. This
     * component mounts as soon as the modal opens, but its tab BODY does not:
     * the dossier arrives over the network, so IndustryCardGrid mounts a few
     * hundred milliseconds later. The store clears the one-shot hints on a
     * timer sized for the panel cross-fade, and that timer wins the race, so
     * the grid saw an already cleared prop and opened nothing. `tab` survived
     * only because a useState initialiser reads the prop at mount. This does
     * the same for the card. */
    const [cardHint] = useState<string | undefined>(initialCard);
    const [programmeOpen, setProgrammeOpen] = useState(false);
    /* Country-switch reset · when the dossier swaps to a DIFFERENT country
     * we drop back to the Capability landing. We must NOT do this on the
     * first mount, or it would clobber the initialTab deep-link set by a
     * CountryCompact tile (round-5 #1 · tiles routed everything to
     * Capability before this guard existed). The ref starts at the mount
     * iso3 so the effect only fires on a genuine subsequent change. */
    const mountedIsoRef = useRef(iso3);
    useEffect(() => {
        if (mountedIsoRef.current === iso3) return; // first mount · honor initialTab
        mountedIsoRef.current = iso3;
        setTab('Capability');
        setSubTab(SUB_TABS.Capability[0]);
        setProgrammeOpen(false);
    }, [iso3]);

    /** Pick a main tab and reset the sub-tab to its first sub-section
     *  so the user always lands on a populated view. */
    const selectMainTab = (t: Tab) => {
        setTab(t);
        setSubTab(SUB_TABS[t][0]);
    };

    // Loading guard · all hooks above run unconditionally so hook order
    // stays stable; everything below this point needs the resolved
    // dossier. Mirrors the lazy patterns already used in this file
    // (SATCAT, launches, news all fetch with their own loading copy).
    if (!dFetched) {
        return (
            <div className="ev-head">
                <div className="ev-id">
                    <div className="ev-id-text">
                        <h2 className="ev-name">{name}</h2>
                        <div className="ev-sub">
                            <span className="ev-region-tag">{region}</span>
                        </div>
                    </div>
                </div>
                <p className="ev-empty" style={{ padding: 20 }}>Loading dossier…</p>
            </div>
        );
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d: any = dFetched;

    // ── KPI extraction ──────────────────────────────────────────
    const dem = d.demographics || {};
    const k = kpisOf(d);
    // Render population as a compact figure · fmtCompact handles K/M/B
    // gracefully, so micro-states (Vatican 882, Monaco 39k) don't show "0.0M".
    const popLabel = d.population?.total != null ? fmtCompact(d.population.total) : null;
    const popYear = d.population?.year;
    /* Population pill publisher · read from the actual source block in
     * the dump (usually World Bank, sometimes Census Bureau or Eurostat)
     * rather than hardcoding "World Bank" for every country. */
    const popPublisher = (d.population?.source?.publisher as string | undefined) || 'Official statistics';
    const pressScore = d.communication_environment?.press_freedom_score;

    // ── regional comparison ───────────────────────────
    const reg = regionalAverages(region);
    /* World averages · used by Context/Demographics ComparisonBars
     * so every KPI carries country / region / world at once. */
    const world = worldAverages();
    const delta = (v: number | null, r: number | null): number | null =>
        (v != null && isFinite(v) && r != null) ? v - r : null;
    const fmtKpi = (v: number | null) => (v != null ? String(+v.toFixed(1)) : ' · ');

    // ── KPI strip · regional comparison ─────────────────────────
    // Demographic peer-comparison · the strip complements (rather
    // than duplicates) the operational facts now visible in the
    // Capability card grid below. Each value carries a tone-coded
    // label and a delta vs the regional average so the operator
    // gets context at a glance.
    interface DemKpi {
        l: string;
        v: string;
        u: string;
        d: number | null;
        tone: NoteTone;
        title?: string;
    }
    const kpis: DemKpi[] = [
        { l: 'Median age', v: fmtKpi(k.medianAge), u: 'yr', d: delta(k.medianAge, reg.medianAge), tone: 'sky',     title: kpiSourceTitle(d, 'medianAge') },
        { l: 'Under 25',   v: fmtKpi(k.under25),   u: '%',  d: delta(k.under25,   reg.under25),   tone: 'emerald', title: kpiSourceTitle(d, 'under25') },
        { l: 'Literacy',   v: fmtKpi(k.literacy),  u: '%',  d: delta(k.literacy,  reg.literacy),  tone: 'amber',   title: kpiSourceTitle(d, 'literacy') },
        { l: 'Internet',   v: fmtKpi(k.internet),  u: '%',  d: delta(k.internet,  reg.internet),  tone: 'violet',  title: kpiSourceTitle(d, 'internet') },
        { l: 'Gender gap', v: fmtKpi(k.genderGap), u: 'pp', d: delta(k.genderGap, reg.genderGap), tone: 'rose',    title: kpiSourceTitle(d, 'genderGap') },
    ];

    const enrich: any[] = d.country_enrichments || [];

    return (
        <>
            {/* ── HEADER ─────────────────────────────────────────
                Compact single-row id + KPIs · the previous two-row
                version ate too much vertical space and forced the
                body to scroll. */}
            <div className="ev-head">
                {iso2 && (
                    <div
                        className="ev-head-bg"
                        style={{ backgroundImage: `url(https://flagcdn.com/w320/${iso2}.png)` }}
                    />
                )}
                <div className="ev-head-row">
                    <div className="ev-id">
                        {iso2 && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                                className="ev-id-flag"
                                src={`https://flagcdn.com/w80/${iso2}.png`}
                                srcSet={`https://flagcdn.com/w160/${iso2}.png 2x`}
                                alt=""
                                loading="lazy"
                                decoding="async"
                            />
                        )}
                        <div className="ev-id-text">
                            <h2 className="ev-name">{name}</h2>
                            <div className="ev-sub">
                                {popLabel && (
                                    <span className="ev-pop" title={popYear ? `${popPublisher} ${popYear}` : popPublisher}>
                                        POP {popLabel}
                                    </span>
                                )}
                                {popLabel && <span className="ev-dot">·</span>}
                                <span className="ev-region-tag">{region}</span>
                            </div>
                        </div>
                    </div>

                    {/* KPI strip · regional demographic comparison.
                        Sits next to the country name as a single
                        table row of peer-relative facts (delta vs
                        regional average). The operational facts
                        (capability, sovereign launch, ground
                        stations, budget, satellites) live in the
                        Capability card grid below · the strip
                        complements them instead of repeating them. */}
                    <div className="ev-kpis-wrap">
                        <span className="ev-kpis-eyebrow">
                            Regional comparison · vs {region} average
                        </span>
                        <div className="ev-kpis">
                            {kpis.map(k => (
                                <div key={k.l} className="ev-kpi" title={k.title}>
                                    <span className="ev-kpi-l" data-tone={k.tone}>{k.l}</span>
                                    <span className="ev-kpi-v-row">
                                        <span className="ev-kpi-v">{k.v}<em>{k.u}</em></span>
                                        {k.d != null && Math.abs(k.d) >= 0.5 ? (
                                            <span className="ev-kpi-d" data-dir={k.d >= 0 ? 'up' : 'down'}
                                                title={`${k.d >= 0 ? '+' : ''}${k.d.toFixed(1)} vs regional average`}>
                                                {k.d >= 0 ? '▲' : '▼'}{Math.abs(k.d).toFixed(Math.abs(k.d) < 10 ? 1 : 0)}
                                            </span>
                                        ) : <span className="ev-kpi-d ev-kpi-d-flat">≈</span>}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Header actions cluster · modal only. Sources
                        button opens the full bibliography overlay,
                        the print button opens a clean print view the
                        user can print or save as PDF from the browser
                        dialog. Both are outline-style so they don't
                        compete with the title or KPI strip. */}
                    {expanded && (
                        <div className="ev-head-actions">
                            <button
                                type="button"
                                className="ev-export-btn ev-print-btn"
                                onClick={() => {
                                    if (!openPrintableDossier({ name, iso3, iso2, region, d, sp })) {
                                        alert('Allow popups for this site to open the printable report, then try again.');
                                    }
                                }}
                                title="Open a clean print view, then print or save as PDF"
                                aria-label="Print or save as PDF"
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                                    aria-hidden>
                                    <path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z" />
                                </svg>
                                <span className="ev-export-btn-label">Print or save as PDF</span>
                            </button>
                        </div>
                    )}
                </div>

                <nav className="ev-tabs" role="tablist" aria-label="Country dossier sections">
                    {TABS.map(t => {
                        const active = tab === t;
                        return (
                            <button
                                key={t}
                                role="tab"
                                type="button"
                                aria-selected={active}
                                className="ev-tab"
                                data-active={active || undefined}
                                onClick={() => selectMainTab(t)}
                            >
                                {t}
                            </button>
                        );
                    })}
                </nav>

                {/* v4 · sub-tab nav removed · each top tab is now a
                    single-page card grid. Drill-down content lives
                    inside DetailOverlay modals triggered by clicking
                    individual IntelCards. The `setSubTab` machinery
                    is preserved for the URL hint plumbing but the
                    in-UI strip is gone. */}
            </div>

            {/* ── BODY ─────────────────────────────────────────── */
            /* Each main tab + sub-tab combination renders exactly one
               focused block. Single-section sub-tabs render their
               content directly (no Section wrapper) so the sub-tab
               label is the only header · multi-section sub-tabs
               (Capability / Technical, Capability / Posture, Industry
               / Infrastructure) keep Section wrappers to distinguish
               the inner blocks. */}
            <div className="ws-panel-body ev-body" key={`${iso3}-${tab}-${subTab}`}>
                {/* ── Capability · v4 card grid ───────────────────── */}
                {tab === 'Capability' && (
                    <CapabilityCardGrid
                        d={d}
                        iso3={iso3}
                        name={name}
                        enrich={enrich}
                    />
                )}

                {/* ── Industry · v4 card grid ─────────────────────── */}
                {tab === 'Industry' && (
                    <IndustryCardGrid d={d} iso3={iso3} name={name} initialCard={cardHint} />
                )}

                {/* ── Economy · v4 card grid ──────────────────────── */}
                {tab === 'Economy' && (
                    <EconomyCardGrid d={d} iso3={iso3} name={name} region={region} />
                )}

                {/* ── Activity · v4 card grid ─────────────────────── */}
                {tab === 'Activity' && (
                    <ActivityCardGrid d={d} iso3={iso3} name={name} />
                )}

                {/* ── Context · v4 card grid + Briefing band ──────── */}
                {tab === 'Context' && (
                    <ContextCardGrid
                        d={d}
                        iso3={iso3}
                        name={name}
                        region={region}
                        expanded={expanded}
                        kpi={k}
                        reg={reg}
                        world={world}
                        dem={dem}
                        pressScore={pressScore ?? undefined}
                        onJumpTo={(targetTab, targetSub) => {
                            setTab(targetTab as Tab);
                            setSubTab(targetSub);
                        }}
                    />
                )}

                {/* ── Sources · grouped bibliography ──────────────── */}
                {tab === 'Sources' && (
                    <SourcesTabView d={d} name={name} />
                )}
            </div>

            {/* ── STICKY ACTION ────────────────────────────────── */}
            <div className="ev-action">
                {sp && (
                    <button className="ev-programme" onClick={() => setProgrammeOpen(true)}>
                        <span className="ev-programme-star">★</span>
                        Full Programme Dossier
                    </button>
                )}
                <button
                    className="ev-report"
                    onClick={() => {
                        if (!openPrintableDossier({ name, iso3, iso2, region, d, sp })) {
                            alert('Allow popups for this site to open the printable report, then try again.');
                        }
                    }}
                    title="Open a clean print view, then print or save as PDF"
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z" />
                    </svg>
                    Print or save as PDF
                </button>
            </div>

            {programmeOpen && sp && (
                <ProgrammeDossier sp={sp} name={name} iso2={iso2} onClose={() => setProgrammeOpen(false)} />
            )}
        </>
    );
}

/* The inline SourcesTab was replaced by the dedicated Sources tab ·
 * SourcesTabView (grouped by section, tier chips, claim + origin). */
