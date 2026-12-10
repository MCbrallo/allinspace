'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWorkspace } from './workspaceStore';
import {
    EO_CATEGORIES, EO_OVERLAYS,
    describeEoDateAdjustment, eoSelectionFromOverlay, layerMinDate,
    gibsSnapshotUrl,
} from './eoCatalogue';

/**
 * The Earth Observation status bar · pinned to the foot of the canvas,
 * lifted out of WorkspaceGlobe so both the 3D globe and the 2D flat map
 * can render the same legend with the same layout, attribution and
 * actions.
 *
 * the layer + date picker is fused into this strip as a
 * collapsible drawer (one bottom element for the whole tool · chrome
 * budget). Three logical zones on the strip, left
 * to right:
 *   · header block (layer name + served date + chevron toggle, then
 *     metadata and an honest italic line whenever the served date
 *     differs from the requested one),
 *   · colour scale (continuous gradient or categorical chips),
 *   · action cluster (Worldview link + close).
 * The chevron opens the drawer above the strip · catalogue categories
 * on the left, layer rows on the right (the .atlas-pick-* anatomy) and
 * a date control with quick picks at the foot.
 *
 * FASE 5 · two actionable additions, both inside this single bottom
 * element (chrome budget intact, no new FloatingWindow):
 *   · 5.1 · an ACTIVE FIRES analysis card · shown when the fire layer is
 *     active AND a country is selected. Counts via /api/firms (NASA
 *     FIRMS · server-side MAP_KEY). Four visually distinct honest states
 *     (real count / 0 / unavailable / not-configured) plus a loading
 *     shimmer · a number is never shown without its source and date.
 *   · 5.2 · a "Compare two dates" before/after swipe over two GIBS
 *     snapshots · works with no key, draggable divider, honest per-side
 *     captions, reduced-motion safe.
 */

/** ISO date (YYYY-MM-DD) for `daysBack` days before today, UTC. */
const utcIsoDaysAgo = (daysBack: number) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - daysBack);
    return d.toISOString().slice(0, 10);
};

/** ISO date `years` before `iso`. Unclamped · the caller decides whether
 *  a span the mission cannot cover is offered at all. */
function yearsBefore(iso: string, years: number): string {
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCFullYear(d.getUTCFullYear() - years);
    return d.toISOString().slice(0, 10);
}

/** ISO date one year before `iso`, clamped to `minIso` when present. */
function oneYearBefore(iso: string, minIso: string | null): string {
    let out = yearsBefore(iso, 1);
    if (minIso && out < minIso) out = minIso;
    return out;
}

/** The spans people actually compare imagery over. */
const COMPARE_SPANS = [
    { label: '1 year', years: 1 },
    { label: '5 years', years: 5 },
    { label: '10 years', years: 10 },
] as const;

/** ISO date `days` away from `iso`, clamped to the layer's mission start
 *  and to today. A day at a time is how you read imagery: cloud clears,
 *  a fire front moves, a flood recedes. On a phone that is otherwise a
 *  trip through the native date picker for every single step. */
function shiftIso(iso: string, days: number, minIso: string | null, maxIso: string): string {
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    let out = d.toISOString().slice(0, 10);
    if (minIso && out < minIso) out = minIso;
    if (out > maxIso) out = maxIso;
    return out;
}

const QUICK_PICKS = [
    { label: 'Today', daysBack: 0 },
    { label: 'Yesterday', daysBack: 1 },
    { label: 'A week ago', daysBack: 7 },
] as const;

/* ── FIRMS fire-count card · honest data states ────────────────────── */
type FirmsState =
    | { kind: 'loading' }
    | { kind: 'ok'; count: number; from: string; to: string; partial: boolean; ageLabel?: string | null }
    | { kind: 'not-configured' }
    | { kind: 'coverage-unavailable' }
    | { kind: 'unavailable' };

/** Build a provenance-headed CSV of the FIRMS detections and trigger a
 *  download. Every row is real upstream data; the header records source,
 *  window and bbox so the export is self-describing. */
function downloadFirmsCsv(area: NonNullable<ReturnType<typeof useWorkspace>['firmsArea']>): void {
    const dets = area.detections ?? [];
    const header = [
        `# ALL IN SPACE · NASA FIRMS active-fire detections`,
        `# source: ${area.source ?? ''} (NASA FIRMS · LANCE/ESDIS)`,
        `# window: ${area.acqWindow?.from ?? ''} to ${area.acqWindow?.to ?? ''} · bbox(W,S,E,N): ${(area.bbox ?? []).join(',')}`,
        `# total detections: ${area.count ?? dets.length}${area.capped ? ` (CSV capped at ${dets.length} by FRP)` : ''}`,
        `latitude,longitude,frp_mw,confidence,acq_date,acq_time,daynight,brightness_k`,
    ].join('\n');
    const rows = dets.map(d =>
        `${d.lat},${d.lon},${d.frp},${d.confidence},${d.acqDate},${d.acqTime},${d.daynight},${d.brightness}`).join('\n');
    const blob = new Blob([header + '\n' + rows + '\n'], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `firms-fires-${area.acqWindow?.to ?? 'export'}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A tiny inline sparkline of daily detection counts. Pure SVG, no deps. */
function DailySparkline({ daily }: { daily: { date: string; count: number }[] }) {
    if (daily.length < 2) return null;
    const W = 132, H = 30, max = Math.max(...daily.map(d => d.count), 1);
    const step = W / (daily.length - 1);
    const pts = daily.map((d, i) => `${(i * step).toFixed(1)},${(H - (d.count / max) * (H - 4) - 2).toFixed(1)}`).join(' ');
    return (
        <svg className="ws-eo-spark" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img"
            aria-label={`Daily detections, ${daily[0].date} to ${daily[daily.length - 1].date}`}>
            <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.6"
                strokeLinejoin="round" strokeLinecap="round" />
        </svg>
    );
}

export default function EoLegend() {
    const { activeTool, eo, eoDate, setEo, setEoDate, selection, flat, setFlat, firmsArea, requestEoAnalyze, powerPoint, requestPowerAnalyze, eoViewBbox } = useWorkspace();
    const [open, setOpen] = useState(false);
    const [catId, setCatId] = useState<string>(EO_CATEGORIES[0]?.id ?? 'imagery');
    const rootRef = useRef<HTMLDivElement>(null);
    /** The scrolling catalogue, and the rail that jumps and follows it. */
    const layerListRef = useRef<HTMLDivElement>(null);
    const catListRef = useRef<HTMLUListElement>(null);

    /* The drawer is session chrome · collapse it whenever the EO surface
     * goes away so re-entering the tool lands on the default strip. */
    const eoOn = activeTool === 'eo' && !!eo;
    useEffect(() => { if (!eoOn) setOpen(false); }, [eoOn]);

    /* Publish the strip's real height so the map zoom cluster can sit
     * clear of it. On a phone the strip spans the full width and the
     * cluster used to land on top of it, burying the Clear overlay button.
     * A fixed offset would be wrong: the strip changes height as the layer
     * drawer opens, a long layer name wraps, or the fire card appears. */
    useEffect(() => {
        const el = rootRef.current;
        const root = document.documentElement;
        if (!el) { root.style.removeProperty('--ws-eo-legend-h'); return; }
        const ro = new ResizeObserver(() => {
            /* getBoundingClientRect reports PAINTED pixels, and this document
             * runs at `html { zoom: 0.9 }`, so a strip that paints 172px
             * measures 172 and was then written back as a 172px length inside
             * the same zoomed document · which paints at 155. Every rule that
             * reads this token was clearing the strip by a tenth less than
             * the strip actually is, and the layer picker, whose height
             * budget is the screen minus this, was running under the top bar
             * by that tenth. Divide the zoom out and the token means the same
             * thing as every other length in the stylesheet. */
            const zoom = parseFloat(getComputedStyle(root).zoom) || 1;
            const painted = el.getBoundingClientRect().height;
            root.style.setProperty('--ws-eo-legend-h', `${Math.ceil(painted / zoom) + 10}px`);
        });
        ro.observe(el);
        return () => { ro.disconnect(); root.style.removeProperty('--ws-eo-legend-h'); };
    }, [eoOn]);

    /* ESC and click outside close the drawer (workspace convention). */
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        const onDown = (e: PointerEvent) => {
            if (rootRef.current && e.target instanceof Node && !rootRef.current.contains(e.target)) setOpen(false);
        };
        window.addEventListener('keydown', onKey);
        window.addEventListener('pointerdown', onDown);
        return () => {
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('pointerdown', onDown);
        };
    }, [open]);

    /* Put a category's group at the top of the list. This is what the
     * rail on a wide panel does: it moves the list rather than filtering
     * it, so choosing a category never takes the other fifteen layers off
     * the screen. `scrollTo` on the list itself, not `scrollIntoView`,
     * which would also scroll whatever the panel happens to sit in. */
    const jumpToCategory = useCallback((id: string) => {
        const root = layerListRef.current;
        const sec = root?.querySelector<HTMLElement>(`[data-cat-id="${id}"]`);
        if (!root || !sec) return;
        setCatId(id);
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        root.scrollTo({ top: sec.offsetTop, behavior: still ? 'auto' : 'smooth' });
    }, []);

    /* Is there more list below the fold? The stylesheet fades the bottom
     * edge when there is, so a row cut in half by the panel's edge reads
     * as "keep going" instead of as a panel that got clipped · which is
     * exactly what this whole surface used to look like. Written as a DOM
     * flag rather than as state: it changes on every frame of a scroll,
     * and nothing renders from it. */
    const markOverflow = (root: HTMLDivElement) => {
        root.dataset.more = root.scrollTop + root.clientHeight < root.scrollHeight - 2 ? 'true' : 'false';
    };

    /* And the rail follows the list back. A highlight that only moves when
     * you click it is a lie the moment you scroll past it, so the rail
     * reads the list's own scroll position: the current category is the
     * last group whose heading has reached the top. */
    useEffect(() => {
        if (!open) return;
        const root = layerListRef.current;
        if (!root) return;
        markOverflow(root);
        let raf = 0;
        const read = () => {
            raf = 0;
            markOverflow(root);
            const secs = Array.from(root.querySelectorAll<HTMLElement>('[data-cat-id]'));
            let current = secs[0]?.dataset.catId;
            for (const s of secs) if (s.offsetTop - root.scrollTop <= 12) current = s.dataset.catId;
            if (current) setCatId(prev => (prev === current ? prev : current));
        };
        const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
        root.addEventListener('scroll', onScroll, { passive: true });
        return () => { root.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
    }, [open]);

    /* Open on the layer you are looking at.
     *
     * The list holds all sixteen layers and opens at the top of the first
     * one, so entering the tool on Land Surface Temperature, night · sixth
     * category, third layer · used to open a panel with the active layer
     * nowhere on it. It lands on the GROUP rather than the row, so the
     * layer arrives with the heading that says what it is. */
    useEffect(() => {
        if (!open) return;
        const root = layerListRef.current;
        const row = root?.querySelector<HTMLElement>('.ws-eo-layer[data-active="true"]');
        if (!root) return;
        const sec = row?.closest<HTMLElement>('[data-cat-id]');
        root.scrollTop = sec ? sec.offsetTop : 0;
        markOverflow(root);
    }, [open]);

    /* Honest date · the renderers resolve the requested date through
     * `resolveEoDate` (latency offset, 8 day snapping, mission clamps),
     * so the strip shows the date actually served and explains the
     * adjustment whenever it differs from the request. */
    const activeOverlay = eo ? (EO_OVERLAYS[eo.overlayId]?.overlay ?? null) : null;
    const adjustment = activeOverlay ? describeEoDateAdjustment(activeOverlay, eoDate) : null;
    const servedDate = adjustment?.resolvedDate ?? eoDate;
    const minIso = activeOverlay ? layerMinDate(activeOverlay) : null;
    const todayIso = utcIsoDaysAgo(0);

    /* ── 5.1 · FIRMS active-fire count ─────────────────────────────── */
    const fireLayer = eo?.overlayId === 'fire_hotspots';
    /* Climate & Weather layers get a real point readout from NASA POWER. */
    const climateLayer = eo?.categoryId === 'climate';
    const selCountry = selection?.type === 'country' ? selection : null;
    const showFireCard = fireLayer && !!selCountry;
    const [fireDays, setFireDays] = useState<1 | 7>(1);
    const [firms, setFirms] = useState<FirmsState>({ kind: 'loading' });

    /* Fetch a FIRMS count into state. `cancelledRef` lets a newer request
     * (or an unmount) discard a late response. Returns nothing · the
     * loading state is set by the caller so the effect rule stays happy. */
    const fetchFirms = useCallback((iso3: string, days: 1 | 7, cancelledRef: { v: boolean }) => {
        fetch(`/api/firms?iso3=${encodeURIComponent(iso3)}&days=${days}`)
            .then(r => r.json())
            .then(d => {
                if (cancelledRef.v) return;
                if (d?.status === 'ok' && Number.isFinite(d.count)) {
                    setFirms({
                        kind: 'ok', count: d.count,
                        from: d.acqWindow?.from ?? '', to: d.acqWindow?.to ?? '',
                        partial: !!d.partial, ageLabel: d.ageLabel ?? null,
                    });
                } else if (d?.status === 'not-configured') {
                    setFirms({ kind: 'not-configured' });
                } else if (d?.status === 'coverage-unavailable') {
                    setFirms({ kind: 'coverage-unavailable' });
                } else {
                    setFirms({ kind: 'unavailable' });
                }
            })
            .catch(() => { if (!cancelledRef.v) setFirms({ kind: 'unavailable' }); });
    }, []);

    const fireIso3 = selCountry?.iso3;
    useEffect(() => {
        if (!showFireCard || !fireIso3) return;
        const ref = { v: false };
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFirms({ kind: 'loading' });
        fetchFirms(fireIso3, fireDays, ref);
        return () => { ref.v = true; };
    }, [showFireCard, fireIso3, fireDays, fetchFirms]);

    /* Retry · re-runs the same fetch with a fresh loading flash. */
    const retryFirms = useCallback((iso3: string, days: 1 | 7) => {
        const ref = { v: false };
        setFirms({ kind: 'loading' });
        fetchFirms(iso3, days, ref);
    }, [fetchFirms]);

    /* ── 5.2 · two-date before/after swipe ─────────────────────────── */
    const [compareOpen, setCompareOpen] = useState(false);
    /* Both frames are live renders on NASA's servers, which take a moment
     * and can fail. Neither image had any state at all: a slow render was
     * an empty box and a failed one was an empty box, indistinguishable
     * from a date with no imagery. Keyed by url, so a frame that has not
     * reported is loading and a frame that has keeps its answer. */
    const [frameState, setFrameState] = useState<Partial<Record<string, 'ok' | 'error'>>>({});
    const [compareDate, setCompareDate] = useState<string>(() => oneYearBefore(eoDate, minIso));
    const [divider, setDivider] = useState(50); // % from left where the split sits
    const swipeRef = useRef<HTMLDivElement>(null);
    const draggingRef = useRef(false);

    /* Closing the EO surface or the layer changing resets the swipe so
     * re-entering lands on the single view. */
    const activeOverlayId = eo?.overlayId;
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCompareOpen(false);
        /* `flat` is in here because the comparison is the flat map's view ·
         * going back to the globe leaves it with nothing to show. */
    }, [eoOn, activeOverlayId, flat]);

    const openCompare = () => {
        setCompareDate(oneYearBefore(eoDate, minIso));
        setDivider(50);
        setCompareOpen(true);
        /* The drawer and the swipe are both anchored to the top edge of
         * the strip, so two open at once means one on top of the other.
         * On a wide map that is untidy; on a phone, where each of them is
         * the full width of the screen, it hides one of them completely. */
        setOpen(false);
    };

    const moveDivider = useCallback((clientX: number) => {
        const el = swipeRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const pct = ((clientX - rect.left) / rect.width) * 100;
        setDivider(Math.min(98, Math.max(2, pct)));
    }, []);

    useEffect(() => {
        if (!compareOpen) return;
        const onMove = (e: PointerEvent) => { if (draggingRef.current) moveDivider(e.clientX); };
        const onUp = () => { draggingRef.current = false; };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setCompareOpen(false); };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('keydown', onKey);
        };
    }, [compareOpen, moveDivider]);

    /* Renders inside the EO tool when a layer is picked. (Hooks above run
     * unconditionally · the early return only gates the rendered tree.) */
    if (!eoOn || !eo) return null;

    const toggleDrawer = () => {
        /* Opening lands the rail on the active layer's category · the
         * effect above then scrolls the list to match it. */
        if (!open) { setCatId(eo.categoryId); setCompareOpen(false); }
        setOpen(!open);
    };

    /* Per-side served dates for the swipe · honest hints reuse the same
     * describeEoDateAdjustment as the single view. */
    const aAdj = activeOverlay ? describeEoDateAdjustment(activeOverlay, eoDate) : null;
    const bAdj = activeOverlay ? describeEoDateAdjustment(activeOverlay, compareDate) : null;
    const aServed = aAdj?.resolvedDate ?? eoDate;
    const bServed = bAdj?.resolvedDate ?? compareDate;
    /* The two frames · THIS view, on two dates.
     *
     * They used to be the whole planet, every time, because the bbox in
     * `gibsSnapshotUrl` was a literal. Rendered into a 560px panel from a
     * 1024px source that is about 71km to the pixel: Spain is fourteen
     * pixels across, and no local change · a burn scar, a flood, a lake
     * going · can be seen at that scale. The comparison was two thumbnails
     * of a planet with a divider between them.
     *
     * `eoViewBbox` is the flat map's own rectangle, published on every
     * settled move, so the pair follows you. On the globe there is no
     * rectangle to follow and the panel says so rather than quietly
     * showing the world again. */
    const compareBbox = eoViewBbox;
    const compareAspect = compareBbox
        ? Math.abs(compareBbox[2] - compareBbox[0]) / Math.max(1e-6, Math.abs(compareBbox[3] - compareBbox[1]))
        : 2;
    /* Plain consts, not memos · this sits below the component's early
     * return, where a hook cannot go, and the work is string building. */
    const aUrl = activeOverlay && compareBbox ? gibsSnapshotUrl(activeOverlay, aServed, { bbox: compareBbox, width: 1024 }) : '';
    const bUrl = activeOverlay && compareBbox ? gibsSnapshotUrl(activeOverlay, bServed, { bbox: compareBbox, width: 1024 }) : '';
    /* Load state is READ from the url, not reset by an effect when the url
     * changes: a frame nobody has reported on yet is, by definition, still
     * loading. No effect, nothing to keep in step, and moving the map
     * cannot leave a stale "ok" behind. */
    const aState = frameState[aUrl] ?? 'loading';
    const bState = frameState[bUrl] ?? 'loading';

    return (
        <div className="ws-eo-legend" ref={rootRef} role="figure" aria-label={`Legend for ${eo.label}`}>
            {/* Everything that is IN FLOW lives in this wrapper; the drawer
                and the swipe are out of flow and stay outside it.

                It is `display: contents` on a desktop, so the three column
                grid is untouched and the fire / analysis cards keep their
                `grid-column: 1 / -1`. On a phone it becomes the scrolling
                box, which is the whole point of it: the phone rules used to
                put `overflow-y: auto` on `.ws-eo-legend` itself to cap the
                strip's height, and an overflow value other than visible
                makes an element clip its absolutely positioned descendants.
                The drawer and the swipe are both anchored at
                `bottom: calc(100% + 12px)`, entirely inside the block-start
                overflow region, which no amount of scrolling can reach. So
                on every phone the layer and date menu opened in the DOM,
                set aria-expanded, rotated its chevron, and painted nothing
                · with True Color the only layer the tool could ever show.
                Capping the height of the content is the job; clipping the
                element that anchors the menus was the side effect. */}
            <div className="ws-eo-legend-body">
                <div className="ws-eo-legend-info">
                    <button
                        type="button"
                        className="ws-eo-head"
                        onClick={toggleDrawer}
                        aria-expanded={open ? 'true' : 'false'}
                        aria-controls="ws-eo-drawer"
                        aria-label={`${eo.label} · ${servedDate} · change layer or date`}
                    >
                        <span className="ws-eo-legend-title">{eo.label}</span>
                        <span className="ws-eo-legend-sep" aria-hidden>·</span>
                        <span className="ws-eo-legend-date">{servedDate}</span>
                        <svg className="ws-eo-head-chev" width="12" height="12" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M6 15l6-6 6 6" />
                        </svg>
                    </button>
                    <p className="ws-eo-legend-meta">
                        <span>NASA GIBS</span>
                        {eo.satellite && (<><span className="ws-eo-legend-sep" aria-hidden>·</span><span>{eo.satellite}</span></>)}
                        {eo.resolution && (<><span className="ws-eo-legend-sep" aria-hidden>·</span><span>{eo.resolution}</span></>)}
                    </p>
                    {adjustment?.hint && (
                        <p className="ws-eo-legend-hint">{adjustment.hint}</p>
                    )}
                    {/* On the globe the imagery is a single whole-Earth snapshot.
                        Full-resolution zoom and the fire analysis live on the flat
                        map · point the user there rather than silently degrading. */}
                    {!flat && (
                        <button type="button" className="ws-eo-tomap" onClick={() => setFlat(true)}>
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 3v18" />
                            </svg>
                            <span>Open the map for full-resolution zoom{fireLayer ? ' and fire analysis' : ''}</span>
                        </button>
                    )}
                </div>

                <div className="ws-eo-legend-scale">
                    {eo.legend && eo.legend.length > 0 ? (
                        (eo.legendType ?? 'continuous') === 'continuous' ? (
                            /* Continuous · the gradient is painted from ALL color stops
                               so the bar mirrors the GIBS colormap; only stops with a
                               non-empty label become ticks under the bar (typically 3 to
                               5 anchors so the row is readable). */
                            <>
                                <span
                                    className="ws-eo-scale-gradient"
                                    style={{
                                        background: `linear-gradient(to right, ${eo.legend.map(s => s.color).join(', ')})`,
                                    }}
                                    aria-hidden
                                />
                                <div className="ws-eo-scale-ticks">
                                    {eo.legend.filter(s => s.label).map((s, i) => (
                                        <span key={i} className="ws-eo-scale-tick">{s.label}</span>
                                    ))}
                                </div>
                            </>
                        ) : (
                            /* Categorical · one chip per class. */
                            <div className="ws-eo-scale-cats">
                                {eo.legend.map((s, i) => (
                                    <span key={i} className="ws-eo-scale-cat">
                                        <span className="ws-eo-scale-chip" style={{ background: s.color }} />
                                        <span className="ws-eo-scale-tag">{s.label}</span>
                                    </span>
                                ))}
                            </div>
                        )
                    ) : (
                        /* No data ramp (true colour, fire points) · the catalogue's
                           own one line reading guide keeps the zone honest. */
                        <p className="ws-eo-legend-empty">{activeOverlay?.visual ?? 'No colour scale for this layer.'}</p>
                    )}
                </div>

                <div className="ws-eo-legend-actions">
                    {/* The comparison shows THIS view on two dates, so it
                        needs a view · a rectangle it can ask NASA to render.
                        The globe has none, and the previous answer to that
                        was to render the whole planet into a 560px panel,
                        where a pixel is 71km and nothing local can be seen.
                        On the globe the button now does what the fire scan
                        and the climate readout already do: it takes you to
                        the map, where the question can be answered. */}
                    {flat ? (
                        <button
                            type="button"
                            className="ws-eo-compare-toggle"
                            data-on={compareOpen || undefined}
                            onClick={() => (compareOpen ? setCompareOpen(false) : openCompare())}
                            aria-pressed={compareOpen ? 'true' : 'false'}
                            title="Compare this view on two dates"
                        >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                <path d="M12 3v18" /><path d="M5 8l-3 4 3 4" /><path d="M19 8l3 4-3 4" />
                            </svg>
                            <span>Compare dates</span>
                        </button>
                    ) : (
                        <button
                            type="button"
                            className="ws-eo-compare-toggle"
                            onClick={() => setFlat(true)}
                            title="The date comparison follows the map's view"
                        >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                <path d="M12 3v18" /><path d="M5 8l-3 4 3 4" /><path d="M19 8l3 4-3 4" />
                            </svg>
                            <span>Compare on the map</span>
                        </button>
                    )}
                    <a
                        className="ws-eo-legend-link"
                        href={`https://worldview.earthdata.nasa.gov/?l=${encodeURIComponent(eo.gibsLayer)}&t=${servedDate}`}
                        target="_blank" rel="noreferrer"
                        title="Open this layer in NASA Worldview"
                    >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M14 4h6v6" /><path d="M10 14l10-10" />
                            <path d="M20 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5" />
                        </svg>
                        <span>Worldview</span>
                    </a>
                    {/* A "back to Tools" button used to sit here on a phone. It
                        existed because the Tools rail stood down whenever a tool
                        was open at that width, which left this bar as the only
                        surface on screen and therefore the only possible way
                        back. The six tools are a permanent bottom tab bar now
                        (MobileTabBar), so the way back never leaves the screen
                        and a second button doing the same job is one more thing
                        in a bar that had no room for it. */}
                    <button
                        type="button"
                        className="ws-eo-legend-close"
                        onClick={() => setEo(null)}
                        aria-label="Clear overlay"
                        title="Clear overlay"
                    >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M6 6l12 12M18 6l-12 12" />
                        </svg>
                    </button>
                </div>

                {/* ── 5.1 · ACTIVE FIRES analysis card · only when the fire layer
                    is active AND a country is selected. A radius-10 card inside
                    the radius-12/14 glass strip. Every number carries source +
                    acquisition date; loading / 0 / unavailable / not-configured
                    are visually distinct states. ── */}
                {showFireCard && selCountry && (
                    <div className="ws-eo-fire" aria-live="polite" aria-busy={firms.kind === 'loading' ? 'true' : 'false'}>
                        <div className="ws-eo-fire-top">
                            <span className="ws-eo-fire-eyebrow">
                                Active fires · last {fireDays === 1 ? '24h' : '7d'}
                            </span>
                            <div className="ws-eo-fire-seg" role="group" aria-label="Detection window">
                                <button
                                    type="button" className="ws-eo-fire-segbtn"
                                    data-on={fireDays === 1 || undefined}
                                    disabled={firms.kind === 'loading'}
                                    onClick={() => setFireDays(1)}
                                >24h</button>
                                <button
                                    type="button" className="ws-eo-fire-segbtn"
                                    data-on={fireDays === 7 || undefined}
                                    disabled={firms.kind === 'loading'}
                                    onClick={() => setFireDays(7)}
                                >7d</button>
                            </div>
                        </div>

                        {firms.kind === 'loading' && (
                            <>
                                <span className="ws-eo-fire-shimmer" aria-hidden />
                                <p className="ws-eo-fire-cap">Counting detections over {selCountry.name}…</p>
                            </>
                        )}

                        {firms.kind === 'ok' && (
                            <>
                                <span className="ws-eo-fire-value">{firms.count.toLocaleString('en-US')}</span>
                                <p className="ws-eo-fire-cap">
                                    {firms.count === 0
                                        ? `No active fire detections in this window · over ${selCountry.name}`
                                        : `detected over ${selCountry.name} · VIIRS NOAA-20 · ${firms.to || servedDate}`}
                                    {firms.partial && firms.ageLabel ? ` · ${firms.ageLabel.toLowerCase()}` : ''}
                                </p>
                            </>
                        )}

                        {firms.kind === 'unavailable' && (
                            <>
                                <span className="ws-eo-fire-state">Fire count unavailable</span>
                                <p className="ws-eo-fire-cap">
                                    NASA FIRMS did not respond ·{' '}
                                    <button type="button" className="ws-eo-fire-retry"
                                        onClick={() => retryFirms(selCountry.iso3, fireDays)}>try again</button>
                                </p>
                            </>
                        )}

                        {firms.kind === 'coverage-unavailable' && (
                            <>
                                <span className="ws-eo-fire-state">Coverage unavailable</span>
                                <p className="ws-eo-fire-cap">NASA FIRMS has no published extent for {selCountry.name}.</p>
                            </>
                        )}

                        {firms.kind === 'not-configured' && (
                            <>
                                <span className="ws-eo-fire-state">Fire data not configured</span>
                                <p className="ws-eo-fire-cap">A NASA FIRMS key is not set on this server, so live counts are off.</p>
                            </>
                        )}

                        <a className="ws-eo-fire-src"
                            href={`https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;l:viirs_noaa20;@${''}`}
                            target="_blank" rel="noreferrer">
                            Source · NASA FIRMS (LANCE / ESDIS)
                        </a>
                    </div>
                )}

                {/* ── AREA ANALYSIS · viewport-wide FIRMS dataset. Turns the fire
                    layer into something you can measure: detections plotted on the
                    map, a daily series, and a CSV export. The AOI is the visible
                    map area, so the scan itself runs on the flat map · on the globe
                    the section stays visible (discoverability) with a one-click
                    "Open map to scan" so the analysis is never hidden. ── */}
                {fireLayer && (
                    <div className="ws-eo-analyze" aria-live="polite">
                        <div className="ws-eo-analyze-top">
                            <span className="ws-eo-fire-eyebrow">Analyse fires in view</span>
                            {flat ? (
                                <button
                                    type="button"
                                    className="ws-eo-analyze-run"
                                    onClick={requestEoAnalyze}
                                    disabled={firmsArea?.status === 'loading'}
                                >
                                    {firmsArea?.status === 'loading' ? 'Scanning…' : 'Scan this area'}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    className="ws-eo-analyze-run"
                                    onClick={() => setFlat(true)}
                                    title="The area scan runs on the flat map"
                                >
                                    Open map to scan
                                </button>
                            )}
                        </div>

                        {!flat && (
                            <p className="ws-eo-fire-cap">
                                Switch to the flat map, pan to your area, then scan for active-fire
                                detections (VIIRS, last 3 days). Points plot on the map, with a daily
                                series and a CSV export.
                            </p>
                        )}
                        {flat && !firmsArea && (
                            <p className="ws-eo-fire-cap">
                                Pan and zoom to your area, then scan for active-fire detections
                                (VIIRS, last 3 days). Points plot on the map; export the data as CSV.
                            </p>
                        )}
                        {firmsArea?.status === 'loading' && (
                            <span className="ws-eo-fire-shimmer" aria-hidden />
                        )}
                        {firmsArea?.status === 'not-configured' && (
                            <p className="ws-eo-fire-cap">A NASA FIRMS key is not set on this server, so live detections are off.</p>
                        )}
                        {firmsArea?.status === 'unavailable' && (
                            <p className="ws-eo-fire-cap">NASA FIRMS did not respond · <button type="button" className="ws-eo-fire-retry" onClick={requestEoAnalyze}>try again</button></p>
                        )}
                        {firmsArea?.status === 'ok' && (
                            <>
                                <div className="ws-eo-analyze-stats">
                                    <span className="ws-eo-fire-value">{(firmsArea.count ?? 0).toLocaleString('en-US')}</span>
                                    <span className="ws-eo-analyze-unit">
                                        detections · {Math.round(firmsArea.frpSum ?? 0).toLocaleString('en-US')} MW total FRP
                                    </span>
                                </div>
                                {(firmsArea.daily?.length ?? 0) >= 2 && (
                                    <div className="ws-eo-analyze-spark">
                                        <DailySparkline daily={firmsArea.daily!} />
                                        <span className="ws-eo-analyze-sparklabel">detections / day</span>
                                    </div>
                                )}
                                <p className="ws-eo-fire-cap">
                                    {firmsArea.count === 0
                                        ? 'No active-fire detections in this view for the last 3 days.'
                                        : `VIIRS NOAA-20 · ${firmsArea.acqWindow?.from} to ${firmsArea.acqWindow?.to}${firmsArea.capped ? ` · map shows the ${firmsArea.returned} strongest` : ''}`}
                                </p>
                                {(firmsArea.count ?? 0) > 0 && (
                                    <button type="button" className="ws-eo-analyze-csv" onClick={() => downloadFirmsCsv(firmsArea)}>
                                        Download CSV ({firmsArea.detections?.length ?? 0} rows)
                                    </button>
                                )}
                            </>
                        )}
                    </div>
                )}

                {/* ── CLIMATE NORMALS · NASA POWER point readout for the Climate &
                    Weather layers. The AOI is the flat-map centre · a real value,
                    never interpolated; honest loading / unavailable states. The
                    scan runs on the flat map, so on the globe the section stays
                    visible with a one-click "Open map to read". ── */}
                {climateLayer && (
                    <div className="ws-eo-analyze" aria-live="polite">
                        <div className="ws-eo-analyze-top">
                            <span className="ws-eo-fire-eyebrow">Climate normals here</span>
                            {flat ? (
                                <button
                                    type="button"
                                    className="ws-eo-analyze-run"
                                    onClick={requestPowerAnalyze}
                                    disabled={powerPoint?.status === 'loading'}
                                >
                                    {powerPoint?.status === 'loading' ? 'Reading…' : 'Read this point'}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    className="ws-eo-analyze-run"
                                    onClick={() => setFlat(true)}
                                    title="The climate readout runs on the flat map"
                                >
                                    Open map to read
                                </button>
                            )}
                        </div>

                        {!flat && (
                            <p className="ws-eo-fire-cap">
                                Switch to the flat map, centre it on a place, then read its long-term
                                climate normals · annual mean temperature and precipitation (NASA POWER).
                            </p>
                        )}
                        {flat && !powerPoint && (
                            <p className="ws-eo-fire-cap">
                                Centre the map on a place, then read its 1991-2020 climate normals ·
                                annual mean temperature and total precipitation at that point.
                            </p>
                        )}
                        {flat && powerPoint?.status === 'loading' && (
                            <span className="ws-eo-fire-shimmer" aria-hidden />
                        )}
                        {flat && powerPoint?.status === 'unavailable' && (
                            <p className="ws-eo-fire-cap">
                                NASA POWER did not respond ·{' '}
                                <button type="button" className="ws-eo-fire-retry" onClick={requestPowerAnalyze}>try again</button>
                            </p>
                        )}
                        {powerPoint?.status === 'ok' && (
                            <>
                                <div className="ws-eo-analyze-stats">
                                    <span className="ws-eo-fire-value">
                                        {powerPoint.tempC?.toFixed(1)}<span className="ws-eo-analyze-unit"> °C</span>
                                    </span>
                                    <span className="ws-eo-analyze-unit">
                                        annual mean · {Math.round(powerPoint.precipMmYr ?? 0).toLocaleString('en-US')} mm/yr precipitation
                                    </span>
                                </div>
                                <p className="ws-eo-fire-cap">
                                    At {powerPoint.lat?.toFixed(2)}°, {powerPoint.lon?.toFixed(2)}° · 1991-2020 climatology
                                </p>
                                <a className="ws-eo-fire-src" href="https://power.larc.nasa.gov/" target="_blank" rel="noreferrer noopener">
                                    Source · NASA POWER (satellite + reanalysis)
                                </a>
                            </>
                        )}
                    </div>
                )}
            </div>{/* /.ws-eo-legend-body */}

            {/* ── 5.2 · two-date before/after swipe · draggable divider over
                two GIBS snapshots clipped to the same view. No key needed.
                Lives inside this single bottom element. ── */}
            {compareOpen && activeOverlay && (
                <div className="ws-eo-swipe" role="group" aria-label={`Compare ${eo.label} on two dates`}>
                    <div className="ws-eo-swipe-head">
                        {/* It said "Compare two dates" and nothing else, on a
                            panel that covers the strip naming the layer. Two
                            dates of WHAT was a question the panel could not
                            answer about itself. */}
                        <span className="ws-eo-swipe-eyebrow">Compare</span>
                        <span className="ws-eo-swipe-layer">{eo.label}</span>
                        <button type="button" className="ws-eo-swipe-close" onClick={() => setCompareOpen(false)}
                            aria-label="Close comparison">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M6 6l12 12M18 6l-12 12" />
                            </svg>
                        </button>
                    </div>
                    <div
                        className="ws-eo-swipe-stage"
                        ref={swipeRef}
                        data-busy={(aState === 'loading' || bState === 'loading') || undefined}
                        style={{
                            ['--divider' as string]: `${divider}%`,
                            /* The stage was a fixed 2/1, which is the shape of
                               the whole planet and of nothing else. It takes
                               the shape of the rectangle it is showing. */
                            ['aspectRatio' as string]: `${Math.min(3, Math.max(0.5, compareAspect))}`,
                        }}
                    >
                        {/* After (later date) is the base layer. */}
                        <img className="ws-eo-swipe-img" src={aUrl} alt={`${eo.label} on ${aServed}`} draggable={false}
                            onLoad={() => setFrameState(m => ({ ...m, [aUrl]: 'ok' }))} onError={() => setFrameState(m => ({ ...m, [aUrl]: 'error' }))} />
                        {/* Before (earlier date) is clipped to the left of the divider. */}
                        <img className="ws-eo-swipe-img ws-eo-swipe-before" src={bUrl} alt={`${eo.label} on ${bServed}`} draggable={false}
                            onLoad={() => setFrameState(m => ({ ...m, [bUrl]: 'ok' }))} onError={() => setFrameState(m => ({ ...m, [bUrl]: 'error' }))} />
                        {(aState === 'loading' || bState === 'loading') && (
                            <span className="ws-eo-swipe-loading" role="status">Rendering both dates…</span>
                        )}
                        {(aState === 'error' || bState === 'error') && (
                            <span className="ws-eo-swipe-failed" role="status">
                                {aState === 'error' && bState === 'error'
                                    ? 'Neither date rendered.'
                                    : `The ${aState === 'error' ? 'later' : 'earlier'} date did not render.`}
                            </span>
                        )}
                        {/* The pills carried a bare date each. Which of the two
                            was the earlier one you had to work out from the
                            numbers, every time you looked. */}
                        <span className="ws-eo-swipe-cap ws-eo-swipe-cap-l">
                            <b>Earlier</b>{bServed}
                        </span>
                        <span className="ws-eo-swipe-cap ws-eo-swipe-cap-r">
                            <b>Later</b>{aServed}
                        </span>
                        {/* A slider, declared as one. It was a button labelled
                            "Drag to compare dates", which told a screen reader
                            nothing about where the split is or that it can be
                            moved with the arrow keys, and gave a finger a 2px
                            target. The bar you see is drawn by a pseudo
                            element; the button itself is a wide invisible
                            column you can actually catch. */}
                        <button
                            type="button"
                            className="ws-eo-swipe-divider"
                            role="slider"
                            aria-label="Reveal the earlier date"
                            aria-orientation="horizontal"
                            aria-valuemin={2}
                            aria-valuemax={98}
                            aria-valuenow={Math.round(divider)}
                            aria-valuetext={`${Math.round(divider)}% showing ${bServed}`}
                            onPointerDown={e => { draggingRef.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); }}
                            onKeyDown={e => {
                                const step = e.shiftKey ? 10 : 2;
                                if (e.key === 'ArrowLeft') { e.preventDefault(); setDivider(d => Math.max(2, d - step)); }
                                if (e.key === 'ArrowRight') { e.preventDefault(); setDivider(d => Math.min(98, d + step)); }
                                if (e.key === 'Home') { e.preventDefault(); setDivider(2); }
                                if (e.key === 'End') { e.preventDefault(); setDivider(98); }
                            }}
                        >
                            <span className="ws-eo-swipe-handle" aria-hidden>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                    strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M9 6l-4 6 4 6" /><path d="M15 6l4 6-4 6" />
                                </svg>
                            </span>
                        </button>
                    </div>

                    {/* Choosing the earlier date. It was one native date input
                        wedged into the head, which is the slowest possible way
                        to ask the question this panel exists for: how much has
                        this changed. The spans are the ones people reach for,
                        and each one is clamped to what the mission actually
                        flew, so a span the record cannot cover is disabled
                        rather than quietly served a wrong year. */}
                    <div className="ws-eo-swipe-pick">
                        <span className="ws-eo-swipe-picklabel">Earlier date</span>
                        <div className="ws-eo-swipe-spans" role="group" aria-label="How far back to compare">
                            {COMPARE_SPANS.map(s => {
                                const iso = yearsBefore(eoDate, s.years);
                                const reachable = !minIso || iso >= minIso;
                                return (
                                    <button
                                        key={s.label}
                                        type="button"
                                        className="ws-eo-date-chip"
                                        data-active={compareDate === iso || undefined}
                                        disabled={!reachable}
                                        title={reachable ? undefined : 'This layer does not reach that far back'}
                                        onClick={() => setCompareDate(iso)}
                                    >
                                        {s.label}
                                    </button>
                                );
                            })}
                        </div>
                        <input
                            type="date"
                            className="ws-eo-date-input"
                            value={compareDate}
                            min={minIso ?? undefined}
                            max={todayIso}
                            onChange={e => { if (e.target.value) setCompareDate(e.target.value); }}
                            aria-label="Earlier comparison date"
                        />
                    </div>

                    {(bAdj?.hint || aAdj?.hint) && (
                        <p className="ws-eo-swipe-note">
                            {bAdj?.hint ? `Earlier · ${bAdj.hint}` : ''}{bAdj?.hint && aAdj?.hint ? ' ' : ''}
                            {aAdj?.hint ? `Later · ${aAdj.hint}` : ''}
                        </p>
                    )}
                </div>
            )}

            {open && (
                <div className="ws-eo-drawer" id="ws-eo-drawer" role="group" aria-label="Pick an imagery layer and date">
                    {/* A titled head with its own close button. On a desktop
                        the drawer is a small card next to the chevron that
                        opened it, so tapping the chevron again is an obvious
                        way back. On a phone it fills the map, the chevron it
                        grew from is underneath it, and there was nothing on
                        the panel that said close. */}
                    <div className="ws-eo-drawer-head">
                        <span className="ws-eo-drawer-eyebrow">Imagery layer</span>
                        <button
                            type="button"
                            className="ws-eo-drawer-close"
                            onClick={() => setOpen(false)}
                            aria-label="Close the layer picker"
                        >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                <path d="M6 6l12 12M18 6l-12 12" />
                            </svg>
                        </button>
                    </div>
                    {/* The catalogue, whole.

                        It used to be a filter: seven categories on one side,
                        and only the chosen category's layers on the other. On
                        a phone that became a row of chips wider than the
                        screen, so the tool opened on a list cut off at both
                        edges, with six of its seven categories out of frame
                        and fifteen of its sixteen layers behind them. You
                        cannot choose from a catalogue you cannot see.

                        Every layer is in one list now, under its category,
                        and the categories are a way of moving through that
                        list rather than a filter on it: on a wide panel the
                        rail on the left jumps the list and follows it as it
                        scrolls, and on a phone the headings do that job by
                        sticking to the top as you pass them. One direction of
                        travel, nothing hidden, nothing clipped. */}
                    <div className="ws-eo-drawer-grid">
                        <ul className="ws-eo-cats" ref={catListRef} aria-label="Jump to a category">
                            {EO_CATEGORIES.map(c => (
                                <li key={c.id}>
                                    <button
                                        type="button"
                                        className="ws-eo-cat"
                                        style={{ ['--cat' as string]: c.color }}
                                        data-active={c.id === catId ? 'true' : 'false'}
                                        onClick={() => jumpToCategory(c.id)}
                                    >
                                        <span className="ws-eo-cat-icon" aria-hidden>
                                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none"
                                                stroke="currentColor" strokeWidth="1.7"
                                                strokeLinecap="round" strokeLinejoin="round">{c.icon}</svg>
                                        </span>
                                        <span className="ws-eo-cat-l">{c.label}</span>
                                        <span className="ws-eo-cat-n">{c.overlays.length}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>

                        <div className="ws-eo-layers" ref={layerListRef}>
                            {EO_CATEGORIES.map(c => (
                                <section
                                    key={c.id}
                                    className="ws-eo-group"
                                    data-cat-id={c.id}
                                    style={{ ['--cat' as string]: c.color }}
                                    aria-label={c.label}
                                >
                                    <h4 className="ws-eo-group-head">
                                        <span className="ws-eo-group-icon" aria-hidden>
                                            <svg viewBox="0 0 24 24" width="15" height="15" fill="none"
                                                stroke="currentColor" strokeWidth="1.8"
                                                strokeLinecap="round" strokeLinejoin="round">{c.icon}</svg>
                                        </span>
                                        <span className="ws-eo-group-l">{c.label}</span>
                                        <span className="ws-eo-group-d">{c.description}</span>
                                    </h4>
                                    <ul className="ws-eo-group-list">
                                        {c.overlays.map(o => {
                                            const on = o.id === eo.overlayId;
                                            return (
                                                <li key={o.id}>
                                                    <button
                                                        type="button"
                                                        className="ws-eo-layer"
                                                        data-active={on ? 'true' : 'false'}
                                                        aria-pressed={on ? 'true' : 'false'}
                                                        onClick={() => setEo(eoSelectionFromOverlay(c.id, o))}
                                                    >
                                                        <span className="ws-eo-layer-body">
                                                            <span className="ws-eo-layer-l">{o.label}</span>
                                                            <span className="ws-eo-layer-p">{o.purpose}</span>
                                                            {(o.satellite || o.resolution) && (
                                                                <span className="ws-eo-layer-meta">
                                                                    {[o.satellite, o.resolution].filter(Boolean).join(' · ')}
                                                                </span>
                                                            )}
                                                        </span>
                                                        {/* The tick is the only thing that STATES which of
                                                            the sixteen is on the globe right now. The
                                                            tinted plate behind the row says it as well,
                                                            but a tint is not a statement, and it is the
                                                            half of the pair that a colour-blind reader
                                                            may not get. */}
                                                        <span className="ws-eo-layer-tick" aria-hidden>
                                                            <svg viewBox="0 0 24 24" width="12" height="12" fill="none"
                                                                stroke="currentColor" strokeWidth="3"
                                                                strokeLinecap="round" strokeLinejoin="round">
                                                                <path d="M4 12.5l5.5 5.5L20 7" />
                                                            </svg>
                                                        </span>
                                                    </button>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </section>
                            ))}
                        </div>
                    </div>
                    <div className="ws-eo-drawer-date">
                        <span className="ws-eo-drawer-eyebrow">Date</span>
                        {/* The input with a day either side of it. Stepping a
                            day is the commonest thing anyone does with an
                            imagery date and the native control makes it a
                            round trip through a calendar. Both ends clamp to
                            the layer's mission start and to today, so neither
                            arrow can ask for a date that does not exist. */}
                        <div className="ws-eo-date-step">
                            <button
                                type="button"
                                className="ws-eo-date-arrow"
                                onClick={() => setEoDate(shiftIso(eoDate, -1, minIso, todayIso))}
                                disabled={!!minIso && eoDate <= minIso}
                                aria-label="Previous day"
                            >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                    strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                    <path d="M15 6l-6 6 6 6" />
                                </svg>
                            </button>
                            <input
                                type="date"
                                className="ws-eo-date-input"
                                value={eoDate}
                                min={minIso ?? undefined}
                                max={todayIso}
                                onChange={e => { if (e.target.value) setEoDate(e.target.value); }}
                                aria-label="Imagery date"
                            />
                            <button
                                type="button"
                                className="ws-eo-date-arrow"
                                onClick={() => setEoDate(shiftIso(eoDate, 1, minIso, todayIso))}
                                disabled={eoDate >= todayIso}
                                aria-label="Next day"
                            >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                    strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                    <path d="M9 6l6 6-6 6" />
                                </svg>
                            </button>
                        </div>
                        <div className="ws-eo-date-quick" role="group" aria-label="Quick date picks">
                            {QUICK_PICKS.map(q => {
                                const iso = utcIsoDaysAgo(q.daysBack);
                                return (
                                    <button
                                        key={q.label}
                                        type="button"
                                        className="ws-eo-date-chip"
                                        data-active={eoDate === iso || undefined}
                                        onClick={() => setEoDate(iso)}
                                    >
                                        {q.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
