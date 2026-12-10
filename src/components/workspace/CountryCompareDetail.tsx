'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useWorkspace } from './workspaceStore';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { useCountries, iso3of, iso2of, nameOf } from './workspaceData';
import { Search } from 'lucide-react';
import { fetchCountryDossier, type ResolvedDossier } from '@/lib/useCountryDossier';
import { kpisOf } from '@/lib/regionalStats';
import { budgetFor, fmtBudget } from '@/lib/budgetData';
import { jurisdictionFor } from '@/lib/jurisdiction';
import { useCompactShell } from '@/lib/useCompactShell';

/**
 * Side-by-side compare for 2-5 countries.
 *
 * Matrix layout (G1, R6) · the comparison is a metric-row matrix, not a
 * stack of cards. Each METRIC is a row and each PICKED COUNTRY is a
 * column, so the user reads one metric across every country on a
 * single line — the canonical compare gesture.
 *
 *   · header row  · sticky country headers · flag + name + iso3 + ✕
 *   · metric rows · one per comparable figure, hi/lo tinted across
 *                   the row (highest green ▲, lowest orange ▼)
 *   · meta rows   · agency / jurisdiction, each cell real or an
 *                   honest empty (—)
 *
 * fit, then scroll gracefully. The sticky label column auto-sizes
 * and the country columns SHARE the remaining width (minmax(0, 1fr)),
 * so at 2-3 picks every column fits the panel with nothing cut. At 4-5
 * picks a comfortable per-column floor forces a horizontal scroll that
 * is made obvious by an edge fade (data-overflow) and a "showing X of N"
 * foot note · never a silent slice. The label column stays sticky-left
 * so metric names hold while countries scroll. All picks (up to the
 * store's MAX_COUNTRY_PICKS = 5) stay reachable.
 *
 * With fewer than 2 picks the ficha renders an instructional empty
 * state in the same panel idiom (no new container) · the Compare tool
 * is never mute.
 */

/** One comparable metric · how to read it out of a dossier and format
 *  it. `accent` rows participate in the hi/lo highlight across columns;
 *  text rows (agency / jurisdiction) just show value or honest empty. */
interface MetricRow {
    key: string;
    label: string;
    /** Numeric value for ranking, or null when absent (honest empty). */
    value: (ctx: ColumnCtx) => number | null;
    /** Rendered cell · gets the raw value so it can append a unit. */
    render: (ctx: ColumnCtx) => React.ReactNode;
    /** When true the row is hi/lo tinted across the compare set. */
    rank?: boolean;
}

interface ColumnCtx {
    iso3: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    d: any;
    k: ReturnType<typeof kpisOf>;
    pop: number | null;
    press: number | null;
    budget: ReturnType<typeof budgetFor>;
    agency: string | null;
    indexed: boolean;
}

const METRICS: MetricRow[] = [
    {
        key: 'pop', label: 'Population', rank: true,
        value: c => c.pop,
        render: c => c.pop != null ? fmtPop(c.pop) : EMPTY,
    },
    {
        key: 'internet', label: 'Internet', rank: true,
        value: c => c.k.internet,
        render: c => c.k.internet != null
            ? <>{c.k.internet.toFixed(0)}<em>%</em></> : EMPTY,
    },
    {
        key: 'medianAge', label: 'Median age', rank: true,
        value: c => c.k.medianAge,
        render: c => c.k.medianAge != null ? c.k.medianAge.toFixed(1) : EMPTY,
    },
    {
        key: 'literacy', label: 'Literacy', rank: true,
        value: c => c.k.literacy,
        render: c => c.k.literacy != null
            ? <>{c.k.literacy.toFixed(0)}<em>%</em></> : EMPTY,
    },
    {
        key: 'press', label: 'Press freedom', rank: true,
        value: c => c.press,
        render: c => c.press != null ? String(Math.round(c.press)) : EMPTY,
    },
    {
        key: 'budget', label: 'Space budget', rank: true,
        value: c => c.budget?.budgetUsd ?? null,
        render: c => c.budget ? fmtBudget(c.budget.budgetUsd) : EMPTY,
    },
    {
        key: 'agency', label: 'Agency',
        value: () => null,
        render: c => c.agency ?? EMPTY,
    },
    {
        key: 'jurisdiction', label: 'Jurisdiction',
        value: () => null,
        render: c => c.indexed
            ? 'Indexed'
            : <span className="ws-cmm-empty-note">Not indexed</span>,
    },
];

const EMPTY = <span className="ws-cmm-empty-note">—</span>;

/** Hi/lo classification across one numeric row (one value per column).
 *  Returns '' | 'hi' | 'lo' aligned to the column order. Pure · lives
 *  at module scope so the marks useMemo has no unstable dependency. */
function markRow(vals: (number | null)[]): string[] {
    const present = vals.filter((v): v is number => v != null && isFinite(v));
    if (present.length < 2) return vals.map(() => '');
    const max = Math.max(...present);
    const min = Math.min(...present);
    return vals.map(v => v == null ? '' : v === max ? 'hi' : v === min ? 'lo' : '');
}

export default function CountryCompareDetail({
    iso3s, names,
}: { iso3s: string[]; names: string[] }) {
    const { select, removePickCountry, togglePickCountry } = useWorkspace();
    const touch = useCompactShell();

    /* Discoverable entry · a searchable list of every country not already in
     * the set, so compare can be started and grown from inside the panel
     * (the ctrl click gesture stays as a power-user shortcut). togglePickCountry
     * adds a country; the store mirrors picks into the compare selection while
     * Compare is active, so the matrix updates in place. Capped at five. */
    const countryFeatures = useCountries();
    const addable = useMemo(() => {
        const picked = new Set(iso3s);
        const seen = new Set<string>();
        const out: { iso3: string; iso2: string; name: string }[] = [];
        for (const f of countryFeatures) {
            const iso3 = iso3of(f.properties);
            const name = nameOf(f.properties);
            if (!iso3 || !name || picked.has(iso3) || seen.has(iso3)) continue;
            seen.add(iso3);
            out.push({ iso3, iso2: iso2of(f.properties), name });
        }
        out.sort((a, b) => a.name.localeCompare(b.name));
        return out;
    }, [countryFeatures, iso3s]);
    const addCountry = (iso3: string, name: string) => togglePickCountry({ iso3, name });
    const atCapacity = iso3s.length >= 5;

    /* Payload · fetch each picked country's dossier from
     * /api/country/[iso3] (the 4.2 MB dump is server-only) instead of
     * resolving from a bundled import. The shared cache makes repeated
     * picks instant and dedupes concurrent fetches. */
    const isoKey = iso3s.join(',');
    const [dossiers, setDossiers] = useState<Record<string, ResolvedDossier>>({});
    useEffect(() => {
        let cancelled = false;
        Promise.all(iso3s.map(iso3 =>
            fetchCountryDossier(iso3)
                .then(d => [iso3, d] as const)
                .catch(() => null),
        )).then(pairs => {
            if (cancelled) return;
            const map: Record<string, ResolvedDossier> = {};
            for (const p of pairs) if (p) map[p[0]] = p[1];
            setDossiers(map);
        });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isoKey]);

    /* Build a column per pick. Countries whose dossier has not resolved
     * yet render with null metrics (honest empties) rather than blocking
     * the whole matrix · the cell values fill in as fetches land. */
    const columns = useMemo<ColumnCtx[]>(() => iso3s.map(iso3 => {
        const d = dossiers[iso3];
        const budget = budgetFor(iso3);
        return {
            iso3,
            d,
            k: kpisOf(d),
            pop: d?.population?.total ?? null,
            press: d?.communication_environment?.press_freedom_score ?? null,
            budget,
            agency: d?.space_capability?.agency_name ?? null,
            indexed: jurisdictionFor(iso3) != null,
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [isoKey, dossiers]);

    /* Pre-compute hi/lo marks for every rankable row · keyed by metric. */
    const marks = useMemo(() => {
        const m: Record<string, string[]> = {};
        for (const metric of METRICS) {
            if (metric.rank) m[metric.key] = markRow(columns.map(c => metric.value(c)));
        }
        return m;
    }, [columns]);

    /* Column count · drives the grid data-cols and the overflow maths.
     * Defined before the overflow hooks below (they read it) and before
     * the empty-state early return, so the hook order is stable across
     * pick counts. */
    const n = columns.length;

    const srMark = (mk: string) => mk === 'hi'
        ? <span className="ws-sr-only"> (highest)</span>
        : mk === 'lo' ? <span className="ws-sr-only"> (lowest)</span> : null;

    /* overflow affordance. The scroller writes data-overflow so the
     * CSS edge fades light up only on the side that has hidden columns,
     * and reports how many country columns are fully visible so the foot
     * note can say "showing X of N" honestly. rAF-coalesced so a fast
     * scroll never thrashes layout; an early-out keeps it silent when
     * everything fits (the 2-3 pick case). */
    const wrapRef = useRef<HTMLDivElement | null>(null);
    const rafRef = useRef<number | null>(null);
    const [visibleCols, setVisibleCols] = useState(0);

    const measureOverflow = useCallback(() => {
        rafRef.current = null;
        const wrap = wrapRef.current;
        if (!wrap) return;
        const maxScroll = wrap.scrollWidth - wrap.clientWidth;
        if (maxScroll <= 1) {
            wrap.dataset.overflow = 'none';
            setVisibleCols(0);
            return;
        }
        const left = wrap.scrollLeft;
        wrap.dataset.overflow = left <= 1 ? 'start'
            : left >= maxScroll - 1 ? 'end'
            : 'mid';
        /* How many whole country columns the viewport holds · the visible
         * track minus the sticky label column, divided by one column's
         * width. Clamp to [1, n] so the note is never nonsensical. */
        const head = wrap.querySelector<HTMLElement>('.ws-cmm-head');
        const label = wrap.querySelector<HTMLElement>('.ws-cmm-label');
        const colW = head?.offsetWidth ?? 0;
        const labelW = label?.offsetWidth ?? 0;
        if (colW > 0) {
            const track = wrap.clientWidth - labelW;
            setVisibleCols(Math.max(1, Math.min(n, Math.floor(track / (colW + 6)))));
        }
    }, [n]);

    const queueMeasure = useCallback(() => {
        if (rafRef.current != null) return;
        rafRef.current = requestAnimationFrame(measureOverflow);
    }, [measureOverflow]);

    /* useLayoutEffect · measure before paint so the fade / note never
     * flash in for the fitting case. Re-runs when the pick count changes
     * (a column added or removed re-flows the track). A ResizeObserver
     * keeps it honest if the panel is dragged wider / narrower. */
    useLayoutEffect(() => {
        const wrap = wrapRef.current;
        if (!wrap || n < 2) return;
        measureOverflow();
        const ro = new ResizeObserver(queueMeasure);
        ro.observe(wrap);
        return () => {
            ro.disconnect();
            if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
        };
    }, [n, isoKey, measureOverflow, queueMeasure]);

    const overflowing = visibleCols > 0 && visibleCols < n;

    /** Remove one country from the compare set · the sync effect in
     *  workspaceStore mirrors pickedCountries back into the
     *  countryCompare selection while Compare is active, so the ficha
     *  re-renders in place (and shows the empty state below 2 picks). */
    const remove = (iso3: string) => removePickCountry(iso3);

    /** Open the single-country dossier when the user clicks the name. */
    const openSingle = (iso3: string, name: string) => {
        select({ type: 'country', iso3, name });
    };

    /* Instructional empty state · fewer than 2 picks. Same panel idiom
     * (head + body), eyebrow + one italic ink-faint line, no new
     * container. Sits after the hooks so the hook order is stable
     * across pick counts. */
    if (iso3s.length < 2) {
        const one = names[0] ?? iso3s[0];
        const oneIso2 = iso3s[0] ? (resolveByISO3(iso3s[0])?.iso2.toLowerCase() ?? '') : '';
        return (
            <>
                <div className="ws-panel-head">
                    <p className="ws-panel-title">Compare countries</p>
                    <p className="ws-panel-sub">Up to five countries side by side</p>
                </div>
                <div className="ws-panel-body">
                    <div className="ws-cmp-start">
                        <p className="ws-cmp-start-title">
                            {iso3s.length === 1 ? 'Add one more country to compare' : 'Add countries to compare'}
                        </p>
                        {iso3s.length === 1 && (
                            <div className="ws-cmp-chips">
                                <span className="ws-cmp-chip">
                                    {oneIso2
                                        ? <img className="ws-cmp-chip-flag" src={`https://flagcdn.com/w40/${oneIso2}.png`} alt="" loading="lazy" />
                                        : <span className="ws-cmp-chip-flag" />}
                                    <span className="ws-cmp-chip-name">{one}</span>
                                    <button
                                        type="button"
                                        className="ws-cmp-chip-x"
                                        onClick={() => remove(iso3s[0])}
                                        aria-label={`Remove ${one}`}
                                    >✕</button>
                                </span>
                            </div>
                        )}
                        <CompareAdder options={addable} onAdd={addCountry} placeholder="Search a country to add…" autoFocus />
                        <p className="ws-cmp-start-hint">
                            Or ctrl click country rows in Atlas, or countries on the globe.
                        </p>
                    </div>
                </div>
            </>
        );
    }

    return (
        <>
            <div className="ws-panel-head">
                <p className="ws-panel-title">Compare countries</p>
                <p className="ws-panel-sub">{n} countries side by side</p>
            </div>
            <div className="ws-panel-body">
                <div
                    className="ws-cmm-wrap"
                    ref={wrapRef}
                    data-overflow="none"
                    onScroll={queueMeasure}
                >
                    <div className="ws-cmm-grid" data-cols={n} aria-label="Country comparison">
                        {/* Header row · sticky country columns. The top-left
                            cell is the sticky corner (label column header). */}
                        <div className="ws-cmm-corner" />
                        {columns.map((c) => {
                            const country = resolveByISO3(c.iso3);
                            const iso2 = country?.iso2.toLowerCase() ?? '';
                            const name = country?.name
                                ?? names[iso3s.indexOf(c.iso3)] ?? c.iso3;
                            return (
                                <div key={c.iso3} className="ws-cmm-head">
                                    {iso2 ? (
                                        <img
                                            className="ws-cmm-flag"
                                            src={`https://flagcdn.com/w40/${iso2}.png`}
                                            srcSet={`https://flagcdn.com/w80/${iso2}.png 2x`}
                                            alt=""
                                            loading="lazy"
                                            decoding="async"
                                        />
                                    ) : (
                                        <span className="ws-cmm-flag ws-cmm-flag-blank" />
                                    )}
                                    <button
                                        type="button"
                                        className="ws-cmm-name"
                                        onClick={() => openSingle(c.iso3, name)}
                                        title={`Open ${name} dossier`}
                                    >
                                        <span className="ws-cmm-name-txt">{name}</span>
                                        <span className="ws-cmm-name-iso">{c.iso3}</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="ws-cmm-close"
                                        onClick={() => remove(c.iso3)}
                                        title={`Remove ${name} from compare`}
                                        aria-label={`Remove ${name} from compare`}
                                    >
                                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none"
                                            stroke="currentColor" strokeWidth="2.4"
                                            strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                            <path d="M6 6l12 12M18 6l-12 12" />
                                        </svg>
                                    </button>
                                </div>
                            );
                        })}

                        {/* Metric rows · sticky label cell on the left, one
                            value cell per country. Numeric rows tint hi/lo. */}
                        {METRICS.map((metric) => (
                            <div key={metric.key} className="ws-cmm-row">
                                <div className="ws-cmm-label">
                                    {metric.label}
                                </div>
                                {columns.map((c, ci) => {
                                    const mk = metric.rank ? (marks[metric.key]?.[ci] ?? '') : '';
                                    return (
                                        <div
                                            key={c.iso3}
                                            className="ws-cmm-cell"
                                            data-x={mk || undefined}
                                        >
                                            <span className="ws-cmm-val">
                                                {metric.render(c)}
                                                {srMark(mk)}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                </div>

                {!atCapacity && (
                    <div className="ws-cmp-addrow">
                        <CompareAdder options={addable} onAdd={addCountry} placeholder="Add another country…" />
                    </div>
                )}

                <p className="ws-cmp-foot">
                    Highest in green ▲ · lowest in orange ▼ across the set.
                    {' '}
                    {/* "Click" is an instruction for a mouse. The compact
                        shell is reached by finger, and the matrix is now
                        reachable there (the country list grew a compare mode
                        because ctrl click has no touch equivalent), so the
                        note that explains it has to match the gesture. */}
                    {touch
                        ? 'Tap a name to open its dossier · the ✕ removes it.'
                        : 'Click a name to open its dossier · the ✕ removes it.'}
                    {overflowing && (
                        <span className="ws-cmp-foot-of">
                            {' · '}showing {visibleCols} of {n} · scroll for the rest
                        </span>
                    )}
                </p>
            </div>
        </>
    );
}

/**
 * Searchable country adder · a typeahead that adds a country to the compare
 * set. The discoverable replacement for "ctrl click only", reused in the
 * empty state and beneath the matrix. Pure presentational · the parent owns
 * the option list (already excludes picked countries) and the add action.
 */
function CompareAdder({
    options, onAdd, placeholder, autoFocus,
}: {
    options: { iso3: string; iso2: string; name: string }[];
    onAdd: (iso3: string, name: string) => void;
    placeholder: string;
    autoFocus?: boolean;
}) {
    const [q, setQ] = useState('');
    const ql = q.trim().toLowerCase();
    const matches = ql
        ? options
            .filter(o => o.name.toLowerCase().includes(ql) || o.iso3.toLowerCase().includes(ql))
            .slice(0, 8)
        : [];
    return (
        <div className="ws-cmp-add">
            <span className="ws-cmp-add-ic" aria-hidden><Search size={14} strokeWidth={1.8} /></span>
            <input
                className="ws-cmp-add-input"
                type="text"
                value={q}
                placeholder={placeholder}
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus={autoFocus}
                onChange={e => setQ(e.target.value)}
                aria-label="Search a country to add to the comparison"
            />
            {matches.length > 0 && (
                <div className="ws-cmp-add-menu">
                    {matches.map(o => (
                        <button
                            key={o.iso3}
                            type="button"
                            className="ws-cmp-add-opt"
                            onClick={() => { onAdd(o.iso3, o.name); setQ(''); }}
                        >
                            {o.iso2
                                ? <img className="ws-cmp-add-flag" src={`https://flagcdn.com/w40/${o.iso2}.png`} alt="" loading="lazy" decoding="async" />
                                : <span className="ws-cmp-add-flag" />}
                            <span className="ws-cmp-add-name">{o.name}</span>
                            <span className="ws-cmp-add-iso">{o.iso3}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

/** Compact population formatter · 1 234 → "1.2 K", 1.2M → "1.2 M". */
function fmtPop(n: number): string {
    if (n >= 1e9) return `${(n / 1e9).toFixed(1)} B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)} M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(0)} K`;
    return String(n);
}
