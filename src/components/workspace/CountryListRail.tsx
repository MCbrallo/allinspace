'use client';

import { useMemo, useState, type ChangeEvent } from 'react';
import { ArrowLeft, Search, Columns2 } from 'lucide-react';
import { useCompactShell } from '@/lib/useCompactShell';
import { useWorkspace } from './workspaceStore';
import { useMapPaintContext } from './useMapPaintContext';
import { useCountries, useSatByIso, useCompanyNodes, iso3of, iso2of, nameOf } from './workspaceData';
import { ATLAS_INDEX } from '@/lib/atlasIndex';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { viewScore } from './jurisdictionScores';
import { topContributors, DIMENSIONS } from '@/lib/jurisdiction';
import { budgetFor, fmtBudget } from '@/lib/budgetData';
import { OVERLAYS } from './overlays/registry';
import FloatingWindow from './FloatingWindow';

/**
 * Country list rail · shared by the country-centric tools.
 *
 * the Atlas paint chips and the treaty sub-selector were
 * removed. The active PAINT is now decided by the active TOOL (Atlas →
 * 'info', Companies → 'companies', Jurisdiction → 'policy' or its treaty
 * view), set in the store's setActiveTool. This rail mounts for all
 * three country-centric tools and reorders the list by whatever paint
 * the active tool selected.
 *
 * Layout:
 *   · Mounts on the LEFT, replacing the Tools rail while a country tool
 *     (Atlas / Companies / Jurisdiction) is active. The back button
 *     returns to Tools (briefing).
 *   · Search input · case-insensitive substring filter.
 *   · Scroll list · flag + name. Click selects the country. With a
 *     non Info paint active the list reorders by that paint's value
 *     (descending · no data sinks to the bottom in alphabetical
 *     order) and each row carries a right aligned value chip.
 *   · Ctrl / Cmd / Shift + click toggles the country in the compare
 *     pick set (same modifier grammar as the globe) WITHOUT touching
 *     the current selection. Picked rows carry a violet stripe over
 *     a gold-soft fill · picked is not selected.
 *   · Compare is reached from Atlas · a quiet "Ctrl click to
 *     compare" hint makes the gesture discoverable; once two or more
 *     countries are picked the hint becomes a "Compare N" button that
 *     opens the matrix (CountryCompareDetail) via the 'compare' tool.
 *     The hint/CTA shows in Atlas only · picks still work in the other
 *     tools, but the compare entry point stays anchored to Atlas to
 *     avoid confusion.
 */

/* Treaty status dot colours · read from the registry's treaty legend
 * so the row chip can never drift from the map ramp. */
/** Every country the dossier holds · the rail's real universe. */
const ATLAS_ISOS = Object.keys(ATLAS_INDEX);

const RATIFIED_DOT = OVERLAYS.treaty.legend?.tiers[0]?.color ?? '#5B7C3E';
const SIGNED_DOT   = OVERLAYS.treaty.legend?.tiers[1]?.color ?? '#C19A35';

/** Per row paint value · `sort` ranks descending; `text` renders as
 *  a tabular figure, `dot` as a status dot (treaty). Null = no data
 *  for this paint · the row sinks to the bottom, no chip. */
interface RowValue {
    sort: number;
    text?: string;
    dot?: string;
    sr: string;
    /** Jurisdiction coverage suffix, e.g. "7 of 10" · shown beside the score. */
    coverage?: string;
    /** True when the score leans on the conservative gap floor (low coverage). */
    provisional?: boolean;
    /** Tooltip explaining a provisional score. */
    title?: string;
    /** Plain-language "leads because" dimensions · jurisdiction total view only. */
    strong?: string[];
    /** Plain-language "weak because" dimensions · jurisdiction total view only. */
    weak?: string[];
    /** Skeleton-tier profile · its score rests largely on the conservative gap
     *  floor, so the row carries an explicit tag rather than reading as a fully
     *  researched, confident figure. */
    skeleton?: boolean;
}

/** Short dimension label for the rail's "leads / weak because" line ·
 *  the full DIMENSIONS labels ("Liability and insurance") are too long for
 *  a 320px row, so a compact noun is used. Falls back to the full label. */
const DIM_SHORT: Record<string, string> = {
    licensing: 'Licensing',
    spectrum: 'Spectrum',
    liability: 'Liability',
    ownership: 'Ownership',
    tax: 'Tax',
    capital: 'Capital',
    talent: 'Talent',
    exportControl: 'Export',
    launchAccess: 'Launch',
    governance: 'Governance',
};

export default function CountryListRail() {
    const {
        activeTool, setActiveTool, selection, select, infraExplorer,
        pickedCountries, togglePickCountry,
        activePaint,
        jurisdictionView,
    } = useWorkspace();
    /* jScores + treatyStatus are memoised inside the paint context ·
     * the same source of truth the two map surfaces consume, so the
     * rail's ranking can never drift from the choropleth. */
    const { jScores, treatyStatus } = useMapPaintContext();
    const countries = useCountries();
    /* Count datasets · the hooks are module cached, so when the map
     * surface already fetched them this is a free read. Only fired
     * while their paint is the active one. */
    const { byIso: satByIso } = useSatByIso(activePaint === 'satellites');
    const { nodes: companyNodes } = useCompanyNodes(activePaint === 'companies', countries);
    const companiesByIso = useMemo(() => {
        const m = new Map<string, number>();
        for (const n of companyNodes) m.set(n.iso3, n.count);
        return m;
    }, [companyNodes]);
    const [query, setQuery] = useState('');
    /* Compare, on a phone.
     *
     * Picking countries for the comparison matrix is a ctrl click, and a
     * phone has no ctrl key: the gesture was unreachable and the hint that
     * advertised it ("Ctrl click to compare") was instructions for hardware
     * the reader does not have. A long press would work but stays invisible,
     * so touch gets a mode instead: flip the toggle and a tap picks rather
     * than opens. The desktop grammar is untouched. */
    const touch = useCompactShell();
    const [pickMode, setPickMode] = useState(false);

    /**
     * The row set is the DOSSIER, not the map geometry.
     *
     * It used to be built purely from the Natural Earth polygon set, which
     * carries 177 features with an ISO code while the dossier holds 208. So
     * 31 countries were missing from the browse list AND from its search, and
     * the footer cheerfully read "All 177 countries listed". Among the
     * missing: Singapore, Malta, Bahrain, Monaco, the Vatican, Hong Kong,
     * Macao, and French Guiana, which this platform researched as a full
     * jurisdiction profile precisely because Kourou matters.
     *
     * A polygon is a decoration for the choropleth, not a licence to exist.
     * Every dossier country is listed and openable; the ones with no polygon
     * simply cannot be painted on the map, which is a property of the
     * geometry file rather than of the country.
     */
    const rows = useMemo(() => {
        /* Geometry supplies the map friendly display name and flag where it
         * has them; it does NOT decide who is on the list. */
        const geo = new Map<string, { name: string; iso2: string }>();
        for (const f of countries) {
            const iso3 = iso3of(f.properties);
            const name = nameOf(f.properties);
            if (!iso3 || !name || geo.has(iso3)) continue;
            geo.set(iso3, { name, iso2: iso2of(f.properties) });
        }

        const out: { iso3: string; iso2: string; name: string; hasPolygon: boolean }[] = [];
        for (const iso3 of ATLAS_ISOS) {
            const g = geo.get(iso3);
            const reg = resolveByISO3(iso3);
            const name = g?.name || reg?.name;
            if (!name) continue;
            out.push({
                iso3,
                iso2: (g?.iso2 || reg?.iso2 || '').toLowerCase(),
                name,
                hasPolygon: !!g,
            });
        }

        /* Entities with a polygon but no dossier are deliberately NOT listed:
         * the Falkland Islands and the French Southern and Antarctic Lands
         * have geometry and nothing to open, and a row that leads to an empty
         * panel is worse than no row. */
        return out.sort((a, b) => a.name.localeCompare(b.name));
    }, [countries]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return rows;
        return rows.filter(r => r.name.toLowerCase().includes(q));
    }, [rows, query]);

    /* Reorder by the active paint's value (F2a.2). Info and None keep
     * the plain alphabetical list with no chips · Info already has the
     * metric picker + map as its reading surface. The sort is stable,
     * so rows without data keep their alphabetical order at the
     * bottom. */
    const ordered = useMemo(() => {
        const valueFor = (iso3: string): RowValue | null => {
            switch (activePaint) {
                case 'policy': {
                    const cs = jScores.get(iso3);
                    const s = viewScore(cs, jurisdictionView);
                    if (s == null) return null;
                    const v = Math.round(s);
                    /* Coverage rides with the headline (total) score only · a
                     * per-dimension view shows that dimension's own figure, not
                     * the country's overall coverage. The headline must carry
                     * "N of 10 assessed" so a partial-data score can never pass
                     * for a confident full-data one (data-trust fix). */
                    if (jurisdictionView === 'total' && cs) {
                        const cov = `${cs.coverage} of ${cs.coverageTotal}`;
                        /* "Leads because / weak because" · a plain-language readout
                         * over the per-dimension sub-scores already in cs.dimensions
                         * (topContributors changes no maths). It makes the headline
                         * number self-explanatory in the row, before the dossier. */
                        const { strong, weak } = topContributors(cs, { maxStrong: 2, maxWeak: 2 });
                        const shortOf = (k: string) => DIM_SHORT[k] ?? k;
                        return {
                            sort: s, text: String(v),
                            coverage: cov,
                            provisional: cs.provisional,
                            skeleton: cs.tier === 'skeleton',
                            strong: strong.map(d => shortOf(d.key)),
                            weak: weak.map(d => shortOf(d.key)),
                            title: cs.tier === 'skeleton'
                                ? `Skeleton-tier profile · treaty, FDI and tax only, scored on a conservative floor for the rest`
                                : cs.provisional
                                ? `Based on ${cs.coverage} of ${cs.coverageTotal} dimensions · the rest are data gaps, scored conservatively`
                                : `All ${cs.coverageTotal} dimensions assessed`,
                            sr: `score ${v} of 100 · ${cov} dimensions assessed${cs.tier === 'skeleton' ? ' · skeleton tier' : cs.provisional ? ' · provisional' : ''}`
                                + (strong.length ? ` · strong: ${strong.map(d => d.label).join(', ')}` : '')
                                + (weak.length ? ` · weak: ${weak.map(d => d.label).join(', ')}` : ''),
                        };
                    }
                    return { sort: s, text: String(v), skeleton: cs?.tier === 'skeleton', sr: `score ${v} of 100` };
                }
                case 'budgets': {
                    const b = budgetFor(iso3);
                    if (!b) return null;
                    const t = fmtBudget(b.budgetUsd);
                    return { sort: b.budgetUsd, text: t, sr: `budget ${t}` };
                }
                case 'satellites': {
                    const n = satByIso.get(iso3) ?? 0;
                    if (n <= 0) return null;
                    return { sort: n, text: n.toLocaleString('en-US'), sr: `${n} satellites` };
                }
                case 'companies': {
                    const n = companiesByIso.get(iso3) ?? 0;
                    if (n <= 0) return null;
                    return { sort: n, text: n.toLocaleString('en-US'), sr: `${n} companies` };
                }
                case 'treaty': {
                    const s = treatyStatus.get(iso3);
                    if (s === 'ratified') return { sort: 2, dot: RATIFIED_DOT, sr: 'ratified' };
                    if (s === 'signed_only') return { sort: 1, dot: SIGNED_DOT, sr: 'signed only' };
                    return null;
                }
                default:
                    return null;
            }
        };
        if (!activePaint || activePaint === 'info' || activePaint === 'eo') {
            return filtered.map(r => ({ ...r, val: null as RowValue | null }));
        }
        const withVals = filtered.map(r => ({ ...r, val: valueFor(r.iso3) }));
        withVals.sort((a, b) => {
            if (a.val && b.val) return b.val.sort - a.val.sort || a.name.localeCompare(b.name);
            if (a.val) return -1;
            if (b.val) return 1;
            return 0; // both no data · stable sort keeps alphabetical order
        });
        return withVals;
    }, [filtered, activePaint, jScores, jurisdictionView, satByIso, companiesByIso, treatyStatus]);

    /* Mount only for the country-centric tools · Atlas,
     * Companies and Jurisdiction all share this rail. Hide while the
     * InfraExplorer drill-down is mounted · the explorer window sits in
     * the same left anchor and the two stacking together looked confusing. */
    const isCountryTool = activeTool === 'atlas'
        || activeTool === 'companies'
        || activeTool === 'jurisdiction';
    if (!isCountryTool || infraExplorer) return null;

    const selectedIso = selection?.type === 'country' ? selection.iso3 : null;
    const pickedIsos = new Set(pickedCountries.map(p => p.iso3));

    /* Per-tool window framing · the rail is shared, so its title
     * and subtitle name the active tool's lens · the list is identical, only
     * the paint that orders it differs. */
    const railTitle =
        activeTool === 'companies'    ? 'Companies'
        : activeTool === 'jurisdiction' ? 'Jurisdiction'
        : 'Countries';
    /* In jurisdiction the rail follows the active paint dimension · when a
     * single dimension is painted the subtitle names it so the reordering
     * is never mysterious (resurrected setJurisdictionView). */
    const jurisdictionDimLabel = jurisdictionView !== 'total'
        ? (DIMENSIONS.find(d => d.key === jurisdictionView)?.label ?? null)
        : null;
    const railSubtitle =
        activeTool === 'companies'    ? 'Ranked by company count.'
        : activeTool === 'jurisdiction'
            ? (jurisdictionDimLabel ? `Ranked by ${jurisdictionDimLabel.toLowerCase()}.` : 'Ranked by overall readiness.')
        : undefined;

    return (
        <FloatingWindow
            id="atlas-countries"
            title={railTitle}
            subtitle={railSubtitle}
            defaultSide="left"
            defaultOffset={20}
            defaultTop={80}
            defaultW={320}
            defaultH={620}
            minW={260}
            minH={320}
            resizable={false}
            leadingAction={
                <button
                    type="button"
                    className="ws-atlas-back-btn"
                    onClick={() => setActiveTool('briefing')}
                    title="Back to Tools"
                    aria-label="Back to Tools"
                >
                    <ArrowLeft size={15} strokeWidth={2} />
                </button>
            }
        >
            {/* Rail header (paint chips + treaty sub removed) · a
                clean compare guidance register closed by a divider. The active
                paint is decided by the active tool now, not chips here. */}
            {activeTool === 'atlas' && (
                <div className="ws-atlas-header">
                    {/* compare guidance + affordance, anchored to Atlas. The
                        hint line is always visible so the gesture is discoverable;
                        once 2+ countries are picked it gives way to the "Compare N"
                        button that opens the matrix. setActiveTool('compare')
                        preserves picks (the store keeps them across the country
                        tools). Without this the back button wiped picks and Compare
                        opened empty. */}
                    {pickedCountries.length >= 2 ? (
                        <button
                            type="button"
                            className="ws-atlas-compare-cta"
                            onClick={() => setActiveTool('compare')}
                        >
                            Compare {pickedCountries.length} countries
                        </button>
                    ) : touch ? (
                        <button
                            type="button"
                            className="ws-atlas-pickmode"
                            data-on={pickMode || undefined}
                            aria-pressed={pickMode}
                            onClick={() => setPickMode(v => !v)}
                        >
                            <Columns2 size={13} strokeWidth={1.9} aria-hidden />
                            {pickedCountries.length === 1
                                ? '1 picked · tap one more'
                                : pickMode
                                    ? 'Tap countries to compare'
                                    : 'Compare countries'}
                        </button>
                    ) : (
                        <p className="ws-atlas-compare-hint ws-atlas-compare-hint-bare">
                            {pickedCountries.length === 1
                                ? '1 country picked · ctrl click one more to compare'
                                : 'Ctrl click to compare'}
                        </p>
                    )}
                    <hr className="ws-atlas-header-rule" aria-hidden />
                </div>
            )}
            <div className="ws-atlas-search">
                <Search size={14} strokeWidth={1.8} aria-hidden />
                <input
                    type="text"
                    value={query}
                    placeholder="Search country…"
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
                    aria-label="Search country"
                />
            </div>
            {ordered.length === 0 ? (
                <p className="ws-fw-empty">No match.</p>
            ) : (
                <ul className="ws-atlas-list" aria-label={`${ordered.length} countries`}>
                    {ordered.map(r => {
                        const active = r.iso3 === selectedIso;
                        const picked = pickedIsos.has(r.iso3);
                        return (
                            <li key={r.iso3}>
                                <button
                                    type="button"
                                    className="ws-atlas-row"
                                    data-active={active || undefined}
                                    data-picked={picked || undefined}
                                    onClick={e => {
                                        /* Additive pick · same modifier grammar as the
                                         * globe (ctrl / cmd / shift). Toggles the pick
                                         * set for Compare without changing what the
                                         * detail panel shows. */
                                        if (pickMode || e.ctrlKey || e.metaKey || e.shiftKey) {
                                            togglePickCountry({ iso3: r.iso3, name: r.name });
                                            return;
                                        }
                                        select({ type: 'country', iso3: r.iso3, name: r.name });
                                    }}
                                    title={r.name}
                                >
                                    {r.iso2 ? (
                                        <img
                                            className="ws-atlas-flag"
                                            src={`https://flagcdn.com/w40/${r.iso2}.png`}
                                            alt=""
                                            loading="lazy"
                                        />
                                    ) : (
                                        <span className="ws-atlas-flag ws-atlas-flag-blank" aria-hidden />
                                    )}
                                    <span className="ws-atlas-rowcol">
                                        <span className="ws-atlas-name">{r.name}</span>
                                        {r.val?.skeleton ? (
                                            <span className="ws-atlas-tier" aria-hidden>Skeleton tier · thin data</span>
                                        ) : r.val && (r.val.strong?.length || r.val.weak?.length) ? (
                                            <span className="ws-atlas-why" aria-hidden>
                                                {r.val.strong && r.val.strong.length > 0 && (
                                                    <span className="ws-atlas-why-strong">
                                                        Strong: {r.val.strong.join(', ')}
                                                    </span>
                                                )}
                                                {r.val.strong && r.val.strong.length > 0
                                                    && r.val.weak && r.val.weak.length > 0 && (
                                                    <span className="ws-atlas-why-sep"> · </span>
                                                )}
                                                {r.val.weak && r.val.weak.length > 0 && (
                                                    <span className="ws-atlas-why-weak">
                                                        Weak: {r.val.weak.join(', ')}
                                                    </span>
                                                )}
                                            </span>
                                        ) : null}
                                    </span>
                                    {r.val && (
                                        <span
                                            className="ws-atlas-val"
                                            data-provisional={r.val.provisional || undefined}
                                            title={r.val.title}
                                        >
                                            {r.val.dot
                                                ? <i className="ws-atlas-val-dot" style={{ background: r.val.dot }} aria-hidden />
                                                : (
                                                    <>
                                                        {r.val.provisional && (
                                                            <i className="ws-atlas-val-prov" aria-hidden>▵</i>
                                                        )}
                                                        <span className="ws-atlas-val-num">{r.val.text}</span>
                                                        {r.val.coverage && (
                                                            <span className="ws-atlas-val-cov">{r.val.coverage}</span>
                                                        )}
                                                    </>
                                                )}
                                            <span className="ws-sr-only"> · {r.val.sr}</span>
                                        </span>
                                    )}
                                    {picked && <span className="ws-sr-only"> (picked for compare)</span>}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
            {/* Overflow foot · the list happens to cut on a clean row
                boundary, so without this line ten visible rows read as the
                whole list (the same "never a silent slice" rule as the
                compare matrix foot). The count also turns honest under a
                search query. */}
            {ordered.length > 0 && (
                <p className="ws-atlas-count">
                    {query.trim()
                        ? `${ordered.length} of ${rows.length} countries match`
                        : `All ${ordered.length} countries listed`}
                </p>
            )}
        </FloatingWindow>
    );
}
