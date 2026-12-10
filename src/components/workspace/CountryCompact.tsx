'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useCountryDossier } from '@/lib/useCountryDossier';
import { useWorkspace } from './workspaceStore';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { kpisOf, regionalAverages, kpiSourceTitle, isComparable } from '@/lib/regionalStats';
import { budgetFor, fmtBudget } from '@/lib/budgetData';
import { companiesForCountry, sectorBreakdown } from '@/lib/companiesByCountry';
import { groundStationsFor } from '@/lib/groundStations';
import { fetchSatcatCounts, satcatProvenance } from '@/lib/satcatHelpers';
import { findTreatyByDossierKey } from '@/lib/treaties';
import { useCompanyByName } from './workspaceData';

/**
 * Country dossier · compact summary card (Phase B disclosure progresiva).
 *
 * Two strata · the existing identity row + 5-KPI strip on top
 * (byte-identical to the dossier header so expanding into the modal
 * feels like a continuation, not a context switch) and a bento grid
 * underneath summarising the country's space posture in seven curated
 * tiles. The full tabbed dossier (charts, tables, bibliography,
 * Generate-report button) lives in the expanded modal.
 *
 * Layout · 6-column grid, three rows:
 *
 *     Row 1 ┃ Capability (3) ┃ Budget (3)
 *     Row 2 ┃ Industry (4)   ┃ Satellites (2)
 *     Row 3 ┃ Agency (2)     ┃ Treaties (2) ┃ Ground stations (2)
 *     Row 4 ┃ ······································· Open full dossier ›
 *
 * Empty handling · tiles whose data is not curated for the selected
 * country render an em dash. The grid keeps its shape so the card
 * does not change silhouette from country to country.
 *
 * Interaction · every tile is itself a button. Click drops a
 * (pendingTab, pendingSubTab) hint into the workspace store and flips
 * rightPanel.wide so the modal opens directly on that category. The
 * footer "Open full dossier" link does the same without a hint, so the
 * modal opens on the default Profile tab.
 *
 * Entry animation · framer-motion stagger spring on mount · each tile
 * settles into place with a touch of overshoot, 45 ms apart. Reads as
 * "the cards have mass" instead of a flat fade-in.
 */

/* Heritage tone palette · subset of the one in CountryDetail.
 *
 * The colours moved to CSS. They used to be written here and
 * applied as `style={{ color }}`, and an inline style beats any stylesheet
 * rule, so the dark theme could not override them: these are deep navy,
 * aubergine and forest greens meant for a white card, and on the dark panel
 * they measured 1.35:1 to 2.68:1 against a 4.5:1 requirement. Ten labels in
 * the dossier were effectively invisible.
 *
 * Now the element carries `data-tone` and the stylesheet picks the value,
 * which is how the rest of the workspace expresses state anyway. The dark
 * tints keep each hue and are computed to clear 5.5:1 on the darkest panel.
 * See --tone-ink in explore.css. */
type Tone = 'sky' | 'amber' | 'emerald' | 'violet' | 'rose';

function tierColor(tier: string): string {
    const l = tier.toLowerCase();
    if (/tier\s*1|leading|high|good/.test(l)) return '#1B5E3F';
    if (/tier\s*2|advanced|emerging|medium|moderate/.test(l)) return '#8B4F1A';
    if (/tier\s*3|low|difficult|problematic/.test(l)) return '#7E2240';
    return '#475467';
}

function tierLabel(raw: string): { rank: string; name: string } {
    const m = raw.match(/tier\s*[_]?\s*(\d)\s*[_\s]?(.*)$/i);
    if (!m) return { rank: 'Tier', name: raw };
    const rank = `Tier ${m[1]}`;
    const rest = m[2].trim().replace(/_/g, ' ');
    const name = rest ? rest.replace(/\b\w/g, c => c.toUpperCase()) : '';
    return { rank, name };
}

function fmtCompact(n?: number | null): string {
    if (n == null) return '—';
    if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
    return String(n);
}

const fmtKpiVal = (v: number | null) => (v != null ? String(+v.toFixed(1)) : '—');

/* ── Bento tile · motion button with stagger spring ───────────────
 * Single primitive used by every cell so the entry choreography, the
 * hover/active feedback and the click handler stay consistent across
 * the grid. The colour comes from the tone prop; the click target
 * carries pendingTab + pendingSubTab so DetailPanel can route the
 * modal directly to the category. */
interface TileProps {
    span: 2 | 3 | 4;
    tone: Tone;
    label: string;
    onPick: () => void;
    children: ReactNode;
    /** Render index · feeds the stagger delay (45 ms each). */
    index: number;
    /** Chip variant · shorter cell for the row-3 trio. */
    chip?: boolean;
    /** Optional full-text tooltip · used when the visible value is
     *  clamped to two lines so the hidden remainder is still reachable
     *  on hover. */
    fullText?: string;
    /** Accessible label announcing where the tile leads · every tile is
     *  a deep-link into the full dossier, so the affordance is spelled
     *  out for screen readers ("Open Capability section"). */
    ariaLabel: string;
}
function Tile({ span, tone, label, onPick, children, index, chip, fullText, ariaLabel }: TileProps) {
    return (
        <motion.button
            type="button"
            className={`ev-bento-tile${chip ? ' ev-bento-chip' : ''}`}
            data-span={String(span)}
            data-tone={tone}
            onClick={onPick}
            aria-label={ariaLabel}
            title={fullText}
            /* Entry · cards settle into place with a touch of overshoot,
               staggered 45 ms each. Spring stiffness / damping give the
               a sense of mass. */
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{
                type: 'spring',
                stiffness: 380,
                damping: 26,
                delay: 0.08 + index * 0.045,
            }}
            /* Hover lifts subtly and recolours the border with the tone;
               active presses back in so the click reads physically. */
            whileHover={{ scale: 1.012, y: -1 }}
            whileTap={{ scale: 0.985 }}
        >
            <span className="ev-bento-l" data-tone={tone}>{label}</span>
            {children}
        </motion.button>
    );
}

export default function CountryCompact({ iso3, name }: { iso3: string; name: string }) {
    const { rightPanel, setRightPanel, select } = useWorkspace();

    // Payload · fetch one country's dossier (4.2 MB dump is
    // server-only) instead of resolving it from a bundled import.
    const dFetched = useCountryDossier(iso3);
    const entry = resolveByISO3(iso3);
    const region = entry?.macro_region || '—';
    const iso2 = entry?.iso2?.toLowerCase() || '';

    // ── Satellites · cached SATCAT count, async on first session call.
    //    Declared here (before the loading guard) so hook order stays
    //    stable regardless of whether the dossier has resolved.
    const [satCount, setSatCount] = useState<number | null>(null);
    const [satStatus, setSatStatus] = useState<'loading' | 'ok' | 'error'>('loading');
    const [satProvenance, setSatProvenance] = useState<string>('CelesTrak SATCAT');
    useEffect(() => {
        let cancelled = false;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSatCount(null);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSatStatus('loading');
        /* Counts only. This card shows one integer, and even a single
         * country's slice can be enormous: the United States has 12,686
         * records and that request weighed 2.1 MB to fill one number. The
         * counts shape is 2.4 KB for every country at once. */
        fetchSatcatCounts().then(payload => {
            if (cancelled) return;
            /* Honest states · a NULL payload is a failed / unreachable fetch
             * (fetchSatcat catches to null), which must NEVER render as a
             * verified zero. A successful payload that simply omits this
             * country means the owner index attributes it no objects · a
             * genuine zero. The two were collapsed before, fabricating a
             * "None on orbit" out of an unknown. */
            if (!payload || !payload.byIso) { setSatStatus('error'); return; }
            const e = payload.byIso[iso3.toUpperCase()];
            setSatCount(e?.count ?? 0);
            setSatProvenance(satcatProvenance(payload));
            setSatStatus('ok');
        });
        return () => { cancelled = true; };
    }, [iso3]);

    // KPI strip needs the regional average · this useMemo depends only
    // on `region` (derived from the registry, not the dossier), so it
    // can run before the loading guard too.
    const reg = useMemo(() => regionalAverages(region), [region]);

    /* Resolved here, above the loading guard, because a hook cannot be
     * called after an early return · the lookup takes undefined and the
     * dossier is not resolved yet on the first render. It is lazy: the
     * company catalogue is 553KB and this is one optional pivot link. */
    const agencyCompany = useCompanyByName(
        (dFetched as { space_capability?: { agency_name?: string } } | null)?.space_capability?.agency_name);

    // Loading guard · everything below needs the resolved dossier.
    if (!dFetched) {
        return (
            <div className="ev-head">
                <div className="ev-id">
                    {iso2 && (
                        <div className="ev-head-bg"
                            style={{ backgroundImage: `url(https://flagcdn.com/w320/${iso2}.png)` }} />
                    )}
                    <div className="ev-id-text">
                        <h2 className="ev-name">{name}</h2>
                        <div className="ev-sub">
                            <span className="ev-cmp-tag">{region}</span>
                        </div>
                    </div>
                </div>
                <p className="ev-empty" style={{ padding: 20 }}>Loading dossier…</p>
            </div>
        );
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d: any = dFetched;
    const popLabel = d.population?.total != null ? fmtCompact(d.population.total) : null;
    const popYear = d.population?.year;
    /* Population pill tooltip · read the actual publisher from the dump
     * (usually World Bank, sometimes Census Bureau or Eurostat) rather
     * than hardcoding "World Bank" for every country. Falls back to a
     * generic "official statistics" if the source block is missing. */
    const popPublisher = (d.population?.source?.publisher as string | undefined) || 'Official statistics';

    // KPI strip · identical wiring to CountryDetail header. `reg` is
    // computed above the loading guard (depends only on region).
    const k = kpisOf(d);
    const delta = (v: number | null, r: number | null) =>
        (v != null && isFinite(v) && r != null) ? v - r : null;
    const kpis: { l: string; v: string; u: string; d: number | null; tone: Tone; title?: string }[] = [
        { l: 'Median age', v: fmtKpiVal(k.medianAge), u: 'yr', d: delta(k.medianAge, reg.medianAge), tone: 'sky',     title: kpiSourceTitle(d, 'medianAge') },
        { l: 'Under 25',   v: fmtKpiVal(k.under25),   u: '%',  d: delta(k.under25,   reg.under25),   tone: 'emerald', title: kpiSourceTitle(d, 'under25') },
        { l: 'Literacy',   v: fmtKpiVal(k.literacy),  u: '%',  d: delta(k.literacy,  reg.literacy),  tone: 'amber',   title: kpiSourceTitle(d, 'literacy') },
        { l: 'Internet',   v: fmtKpiVal(k.internet),  u: '%',  d: delta(k.internet,  reg.internet),  tone: 'violet',  title: kpiSourceTitle(d, 'internet') },
        { l: 'Gender gap', v: fmtKpiVal(k.genderGap), u: 'pp', d: delta(k.genderGap, reg.genderGap), tone: 'rose',    title: kpiSourceTitle(d, 'genderGap') },
    ];

    // Bento data
    const tier = d.space_capability?.capability_tier as string | undefined;
    const tierParsed = tier ? tierLabel(tier) : null;
    const tierAccent = tier ? tierColor(tier) : undefined;
    const agency = d.space_capability?.agency_name as string | undefined;
    const agencyYear = d.space_capability?.agency_established;
    /* Agency kind. Distinguishes a
     * real dedicated national space agency from a telecom-regulator/ministry
     * proxy, an academic institute, an "in formation" body, or none — so the
     * tile never renders a regulator as if it were a space agency. Falls back
     * gracefully for any record the ingest has not classified yet. */
    const agencyKind = d.space_capability?.agency_kind as
        | 'national_agency' | 'institute' | 'in_formation' | 'host' | 'proxy' | 'none' | 'other'
        | undefined;
    const isDedicatedAgency = agencyKind == null || agencyKind === 'national_agency';
    /* Quiet qualifier shown under the name when the body is NOT a dedicated
     * agency, so "ARCEP (acting telecom/space pivot)" reads as a proxy and not
     * as a national space agency. */
    /* A body that has been abolished outranks every other qualifier · Chile's
     * council was once shown here as the country's current space agency, and LeyChile records the decree that created it as derogated
     * on 15 March 2022. Saying "scientific institute" about something that no
     * longer exists would be the smaller truth crowding out the larger one. */
    const agencyStatus = d.space_capability?.agency_status as string | undefined;
    const agencyAbolished = d.space_capability?.agency_abolished_year as number | undefined;
    const agencyQualifier: string | null =
        agencyStatus === 'abolished'
            ? `Abolished${agencyAbolished ? ` ${agencyAbolished}` : ''} · no successor recorded`
        : agencyKind === 'proxy' ? 'Regulator acting as proxy · no dedicated agency'
        : agencyKind === 'institute' ? 'Scientific institute · no dedicated agency'
        : agencyKind === 'in_formation' ? 'Agency in formation'
        : agencyKind === 'host' ? 'Served by partner agencies'
        : agencyKind === 'other' ? 'National space office'
        : null;

    /* The correction notes written by the research passes were reaching the
     * data and stopping there · nothing rendered space_agency_note, so a
     * reader still saw the old claim with no caveat. Qatar's note, that it
     * has no space agency at all after this platform published a fabricated
     * one, had been invisible since the day it was written.
     *
     * Only space_agency_note is used. space_law_note is a general
     * legal-framework line present on all 208 records and says nothing about
     * whether this record is right. */
    const agencyNote = d.space_capability?.space_agency_note as string | undefined;
    const budget = budgetFor(iso3);
    const companies = companiesForCountry(iso3);
    const sectors = sectorBreakdown(iso3);
    const sectorList = sectors.slice(0, 3).map(s => s.sector.label).join(', ');
    const groundStations = groundStationsFor(iso3);

    // UN space treaties · the five canonical instruments tracked by
    // UNOOSA. The 5-square micro-viz below shows per-treaty status
    // visually (filled = ratified, half-tone = signed, empty = no).
    // The full per-treaty detail (which one was ratified when, source
    // citation) lives in the Capability / Legal sub-tab of the modal.
    const TREATY_ORDER = [
        'outer_space_1967',
        'rescue_1968',
        'liability_1972',
        'registration_1975',
        'moon_1979',
    ];
    const treaties: Record<string, string> | undefined = d.legal_framework?.un_treaties;
    const treatyKeys = treaties ? Object.keys(treaties) : [];
    const ratified = treatyKeys.filter(k => /ratified/i.test(treaties![k])).length;
    const treatyTotal = treatyKeys.length || 5;

    // Satellites · the SATCAT count effect is declared above the loading
    // guard (`satCount`) so hook order stays stable.

    /** Open the full dossier modal on a specific category. Drops the
     *  route hints into the store · DetailPanel forwards them as
     *  initialTab/initialSubTab and clears them after consume. */
    const openCategory = (pendingTab?: string, pendingSubTab?: string, pendingCard?: string) => () => {
        setRightPanel({
            ...rightPanel,
            wide: true,
            pendingTab,
            pendingSubTab,
            pendingCard,
        });
    };

    /** Pivot · if the dossier agency matches a Company entity in the
     *  catalogue, the Agency tile click navigates to that company's
     *  ficha. Otherwise it falls back to the Capability / People
     *  sub-tab of the dossier. Strict match only, no fuzzy match,
     *  to avoid wrong pivots. */
    const openAgencyTile = agencyCompany
        ? () => select({ type: 'company', id: agencyCompany.id, name: agencyCompany.name })
        : openCategory('Capability', 'People');

    return (
        <>
            {/* ── HEADER · pinned at the top of the panel. IDENTICAL to
                CountryDetail so expanding the modal feels continuous. ── */}
            <div className="ev-head">
                {iso2 && (
                    <div
                        className="ev-head-bg"
                        style={{ backgroundImage: `url(https://flagcdn.com/w320/${iso2}.png)` }}
                    />
                )}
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
                            {/* A territory with no civilian resident population has
                                nothing to compare. Antarctica sits in the Oceania
                                macro-region in the M49 registry, so
                                its dossier was measured against the Oceania average
                                and its seasonal research staff were averaged into
                                that same benchmark. */}
                            <span className="ev-cmp-tag">
                                {isComparable(iso3)
                                    ? <>▲▼ vs {region} average</>
                                    : 'No civilian resident population · not compared'}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="ev-kpis">
                    {kpis.map(k => (
                        <div key={k.l} className="ev-kpi" title={k.title}>
                            <span className="ev-kpi-l" data-tone={k.tone}>{k.l}</span>
                            <span className="ev-kpi-v">{k.v}<em>{k.u}</em></span>
                            {/* Three states, not two. delta() returns null when
                                the country value or the regional average is
                                missing, and the else branch used to render
                                "≈ region" for it, so a country with no literacy
                                figure at all read "Literacy — ≈ region": a claim
                                that it sits at the regional average, built on
                                nothing. Unknown now says unknown. */}
                            {k.d == null ? (
                                <span className="ev-kpi-d ev-kpi-d-none"
                                    title="No comparison · this country or its region has no figure on record">
                                    no comparison
                                </span>
                            ) : Math.abs(k.d) >= 0.5 ? (
                                <span className="ev-kpi-d" data-dir={k.d >= 0 ? 'up' : 'down'}
                                    title={`${k.d >= 0 ? '+' : ''}${k.d.toFixed(1)} vs regional average`}>
                                    {k.d >= 0 ? '▲' : '▼'} {Math.abs(k.d).toFixed(Math.abs(k.d) < 10 ? 1 : 0)}
                                </span>
                            ) : (
                                <span className="ev-kpi-d ev-kpi-d-flat"
                                    title={`${k.d >= 0 ? '+' : ''}${k.d.toFixed(1)} vs regional average`}>
                                    ≈ region
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* ── BODY · the bento sits in its own flex region with
                  overflow-y: auto so any overflow scrolls WITHIN the
                  bento, not through the whole card. Combined with the
                  fixed-position footer below, this is the definitive
                  fix for the "Open full dossier link disappears when a
                  tile is tall" bug · regardless of how long an agency
                  name or sector list grows, the footer always stays
                  pinned at the bottom and reachable. 99% of countries
                  fit without scroll; the edge cases scroll cleanly. ── */}
            <div className="ev-compact-body">
            <div className="ev-bento">

                {/* Row 1 · Capability + Budget */}
                <Tile span={3} tone="sky" label="Capability" index={0}
                    ariaLabel="Open Capability section"
                    onPick={openCategory('Capability', 'Technical')}>
                    {tierParsed ? (
                        <>
                            <span className="ev-bento-v">
                                {tierAccent && (
                                    <i className="ev-bento-glyph" style={{ background: tierAccent }} aria-hidden />
                                )}
                                <span style={{ color: tierAccent }}>{tierParsed.rank}</span>
                            </span>
                            {/* Subtitle suppressed when it would just say
                                "No Agency" · that information already shows
                                in the dedicated AGENCY tile in row 3, so
                                repeating it here was visual noise. */}
                            {tierParsed.name && !/no agency/i.test(tierParsed.name) && (
                                <span className="ev-bento-sub">{tierParsed.name}</span>
                            )}
                        </>
                    ) : <span className="ev-bento-empty">Tier not assessed</span>}
                </Tile>

                <Tile span={3} tone="emerald" label="Annual budget" index={1}
                    ariaLabel="Open Economy section"
                    onPick={openCategory('Economy', 'Space economy')}>
                    {budget ? (
                        <>
                            <span className="ev-bento-v">{fmtBudget(budget.budgetUsd)}</span>
                            <span className="ev-bento-sub">
                                {budget.year}{budget.trend ? ` · ${budget.trend}` : ''}
                            </span>
                        </>
                    ) : <span className="ev-bento-empty">No public budget figure</span>}
                </Tile>

                {/* Row 2 · Industry (wide) + Satellites */}
                {/* Same rule as the Satellites tile · a count of firms opens
                    the firms, not the tab they sit on. Its old 'Companies'
                    sub-tab hint had been dead since the sub-tabs collapsed to
                    a single Overview entry each, so it silently landed on the
                    Industry grid. */}
                <Tile span={4} tone="violet" label="Aerospace industry" index={2}
                    ariaLabel={companies.length > 0
                        ? `Open the list of ${companies.length} aerospace ${companies.length === 1 ? 'company' : 'companies'}`
                        : 'Open Industry section'}
                    onPick={openCategory('Industry', undefined, companies.length > 0 ? 'companies' : undefined)}>
                    {companies.length > 0 ? (
                        <>
                            <span className="ev-bento-v">
                                {companies.length}
                                <em>{companies.length === 1 ? ' company' : ' companies'}</em>
                            </span>
                            {sectorList && <span className="ev-bento-sub">{sectorList}</span>}
                            <span className="ev-bento-go">View the list ›</span>
                        </>
                    ) : <span className="ev-bento-empty">No companies catalogued</span>}
                </Tile>

                {/* Satellites · opens the roster of the objects it counts.
                    It used to route to Activity, which holds a launch-year
                    histogram and no satellite list at all: the roster lives
                    in Industry. So a tile reading "52 · on orbit" answered
                    with a bar chart, and the 52 were three clicks further on
                    down a path nothing pointed at. Same failure the UN
                    Treaties tile below already documents, and the same fix:
                    send the reader where the data actually is. It now opens
                    the Active satellites card itself rather than the tab
                    holding it, because a tile that names a set should end on
                    that set and not near it. */}
                <Tile span={2} tone="rose" label="Satellites" index={3}
                    ariaLabel={satStatus === 'ok' && satCount != null
                        ? `Open the list of ${satCount.toLocaleString('en-US')} satellites on orbit`
                        : 'Open the satellite list'}
                    onPick={openCategory('Industry', undefined, 'sats')}
                    fullText={satStatus === 'ok' && satCount != null ? `${satCount.toLocaleString('en-US')} on orbit · ${satProvenance}` : undefined}>
                    {satStatus === 'ok' && satCount != null ? (
                        <>
                            <span className="ev-bento-v">{satCount.toLocaleString('en-US')}</span>
                            <span className="ev-bento-sub">on orbit</span>
                            {satCount > 0 && <span className="ev-bento-go">View the list ›</span>}
                        </>
                    ) : satStatus === 'error' ? (
                        <span className="ev-bento-empty">Data unavailable</span>
                    ) : <span className="ev-bento-empty">Loading…</span>}
                </Tile>

                {/* Row 3 · Agency + Treaties + Ground stations (chips) */}
                <Tile span={2} tone="sky" label="Agency" index={4} chip
                    ariaLabel={agencyCompany ? `Open ${agencyCompany.name} dossier` : 'Open Capability section'}
                    onPick={openAgencyTile}
                    fullText={agency && agencyKind !== 'none'
                        ? `${agency}${isDedicatedAgency && agencyYear ? ` · est. ${agencyYear}` : ''}${agencyQualifier ? ` · ${agencyQualifier}` : ''}${agencyNote ? ` · ${agencyNote}` : ''}${agencyCompany ? ' · open dossier' : ''}`
                        : agencyNote ?? undefined}>
                    {/* #35 fix · only a dedicated national space agency renders
                        as an agency with its founding year. A telecom regulator,
                        ministry, institute or "in formation" body is shown with
                        its name but an honest qualifier so it is never mistaken
                        for a dedicated agency. "none" shows the empty state. */}
                    {agency && agencyKind !== 'none' ? (
                        <span className="ev-bento-chip-v">
                            <span className="ev-bento-chip-strong">{agency}</span>
                            {agencyQualifier ? (
                                <span className="ev-bento-chip-mute">{agencyQualifier}</span>
                            ) : isDedicatedAgency && agencyYear ? (
                                <span className="ev-bento-chip-mute"> · est. {agencyYear}</span>
                            ) : null}
                        </span>
                    ) : <span className="ev-bento-empty">No dedicated space agency</span>}
                </Tile>

                {/* UN treaties deep-link · the treaty section lives in the
                    Capability tab (CapabilityCardGrid → Legal framework →
                    TreatyDetail), so landing on Capability puts the user on
                    the section that actually holds the per-treaty status and
                    UNOOSA citations. Routing to Context would land on a tab
                    with no treaty data, so Capability is the honest target. */}
                <Tile span={2} tone="amber" label="UN Treaties" index={5} chip
                    ariaLabel="Open Capability section · UN treaties"
                    onPick={openCategory('Capability', 'Legal')}>
                    {/* No fullText prop · the 5-square micro-viz below
                        already gives per-treaty status visually, and
                        the native browser title tooltip rendered as an
                        intrusive black box on hover. Per-treaty detail
                        lives in the modal's Capability / Legal tab a
                        click away. */}
                    {treatyKeys.length > 0 ? (
                        <span className="ev-bento-chip-v">
                            <span className="ev-bento-chip-strong">{ratified} of {treatyTotal}</span>
                            {/* Five-square micro-viz · one mark per
                                UNOOSA treaty in canonical order. Filled =
                                ratified, half-tone = signed, empty = no.
                                Lets the analyst see "which three" at a
                                glance rather than just the bare count. */}
                            <span className="ev-bento-treaty-grid"
                                role="group"
                                aria-label="UN treaty ratification status">
                                {TREATY_ORDER.map(k => {
                                    const v = treaties?.[k] ?? 'no';
                                    const status = /ratified/i.test(v) ? 'ratified'
                                        : /signed/i.test(v) ? 'signed' : 'no';
                                    const rec = findTreatyByDossierKey(k);
                                    if (!rec) return <i key={k} data-status={status} />;
                                    /* Span-with-role rather than a nested <button> ·
                                       this cell sits inside the Tile's motion.button
                                       wrapper and a button-in-button is invalid HTML
                                       (hydration error). Role + tabIndex + key handler
                                       keep it keyboard reachable from inside the tile. */
                                    return (
                                        <span
                                            key={k}
                                            role="button"
                                            tabIndex={0}
                                            data-status={status}
                                            className="ev-bento-treaty-cell"
                                            title={`Open ${rec.name}`}
                                            onClick={e => {
                                                e.stopPropagation();
                                                select({ type: 'treaty', id: rec.id, name: rec.name });
                                            }}
                                            onKeyDown={e => {
                                                if (e.key !== 'Enter' && e.key !== ' ') return;
                                                e.preventDefault();
                                                e.stopPropagation();
                                                select({ type: 'treaty', id: rec.id, name: rec.name });
                                            }}
                                        />
                                    );
                                })}
                            </span>
                        </span>
                    ) : <span className="ev-bento-empty">No legal status</span>}
                </Tile>

                <Tile span={2} tone="emerald" label="Ground stations" index={6} chip
                    ariaLabel="Open Industry section · ground stations"
                    onPick={openCategory('Industry', 'Infrastructure')}>
                    {groundStations.length > 0 ? (
                        <span className="ev-bento-chip-v">
                            <span className="ev-bento-chip-strong">
                                {groundStations.length} station{groundStations.length === 1 ? '' : 's'}
                            </span>
                        </span>
                    ) : <span className="ev-bento-empty">None catalogued</span>}
                </Tile>

            </div>
            </div>

            {/* ── FOOTER · pinned to the bottom of the panel. Lives
                  outside the scrollable body so it is ALWAYS visible
                  regardless of bento content size. The user's primary
                  next step (open the full dossier) cannot disappear. */}
            <motion.button
                type="button"
                className="ev-bento-more"
                onClick={openCategory()}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 + 7 * 0.045, duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                whileHover={{ x: 2 }}
            >
                <span>Open full dossier</span>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
                    aria-hidden>
                    <path d="M9 6l6 6-6 6" />
                </svg>
            </motion.button>
        </>
    );
}
