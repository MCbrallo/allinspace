'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useWorkspace } from './workspaceStore';
import { METRIC_GROUPS, METRIC_BY_ID, type MetricDef } from './metrics';

/**
 * Atlas · bottom-centre metric picker.
 *
 * Recovers the pre-v2 LegendBar in a lighter form. While Atlas is
 * active and the paint mode is `info`, the pill shows the active
 * metric (label + group) and a click opens a two-column popover ·
 * groups on the left, metrics on the right · for the user to pick
 * the dimension that colours the map. Tier swatches sit under the
 * pill so the colour key stays in view while browsing.
 *
 * Mount conditions:
 *   · `activeTool === 'atlas'`
 *   · `activePaint === 'info'`
 *
 * Other paint modes (budgets, policy, satellites, …) keep their
 * legends in the existing OverlayLegendStack corner chip.
 */
export default function AtlasMetricPicker() {
    const { activeTool, activePaint, activeMetric, setActiveMetric } = useWorkspace();
    const [open, setOpen] = useState(false);
    const cardRef = useRef<HTMLDivElement | null>(null);

    /* Dismiss the popover on outside click or Escape. */
    useEffect(() => {
        if (!open) return;
        const onDown = (ev: MouseEvent): void => {
            if (!cardRef.current) return;
            if (cardRef.current.contains(ev.target as Node)) return;
            setOpen(false);
        };
        const onKey = (ev: KeyboardEvent): void => {
            if (ev.key === 'Escape') setOpen(false);
        };
        window.addEventListener('mousedown', onDown);
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('mousedown', onDown);
            window.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const metric: MetricDef | undefined = METRIC_BY_ID[activeMetric];
    const group = useMemo(
        () => METRIC_GROUPS.find(g => g.metrics.some(m => m.id === activeMetric)),
        [activeMetric],
    );
    /* Group selected inside the popover · defaults to the group of
     * the active metric so the user lands on the right column. */
    const [openGroup, setOpenGroup] = useState<string>(() => group?.id ?? METRIC_GROUPS[0].id);
    const openGroupDef = METRIC_GROUPS.find(g => g.id === openGroup) ?? METRIC_GROUPS[0];

    const shown = activeTool === 'atlas' && activePaint === 'info' && !!metric && !!group;

    /* Publish the pill's height so the country rail can end above it.
     *
     * On a phone this control floats over the rail, and the rail is the whole
     * screen, so the metric name, its legend and its source line printed
     * straight through the country names underneath: text over text, neither
     * readable. Reserving the space is better than moving the control, which
     * belongs at the foot of the map on every width. */
    useEffect(() => {
        const root = document.documentElement;
        const el = cardRef.current;
        if (!shown || !el) { root.style.removeProperty('--ws-metricpick-h'); return; }
        const ro = new ResizeObserver(() => {
            root.style.setProperty('--ws-metricpick-h', `${Math.ceil(el.getBoundingClientRect().height) + 14}px`);
        });
        ro.observe(el);
        return () => { ro.disconnect(); root.style.removeProperty('--ws-metricpick-h'); };
    }, [shown]);

    if (!shown) return null;

    return (
        <div className="atlas-pick" ref={cardRef}>
            {open && (
                <div className="atlas-pick-panel" role="dialog" aria-label="Pick a metric">
                    <ul className="atlas-pick-groups" role="tablist">
                        {METRIC_GROUPS.map(g => (
                            <li key={g.id}>
                                <button
                                    type="button"
                                    className="atlas-pick-group"
                                    data-active={g.id === openGroup || undefined}
                                    onClick={() => setOpenGroup(g.id)}
                                    role="tab"
                                    aria-selected={g.id === openGroup}
                                >
                                    <span className="atlas-pick-group-l">{g.label}</span>
                                    <span className="atlas-pick-group-n">{g.metrics.length}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    <ul className="atlas-pick-metrics">
                        {openGroupDef.metrics.map(m => (
                            <li key={m.id}>
                                <button
                                    type="button"
                                    className="atlas-pick-metric"
                                    data-active={m.id === activeMetric || undefined}
                                    onClick={() => {
                                        setActiveMetric(m.id);
                                        setOpen(false);
                                    }}
                                >
                                    <span className="atlas-pick-metric-body">
                                        <span className="atlas-pick-metric-l">{m.label}</span>
                                        <span className="atlas-pick-metric-src" title={m.source}>{m.source}</span>
                                    </span>
                                    <span className="atlas-pick-metric-cats" aria-hidden>
                                        {m.categories.slice(0, 5).map((c, i) => (
                                            <i key={i} style={{ background: c.color }} />
                                        ))}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <button
                type="button"
                className="atlas-pick-pill"
                data-open={open || undefined}
                onClick={() => setOpen(o => !o)}
                aria-expanded={open}
                title={open ? 'Close metric picker' : 'Pick a metric to paint the map'}
            >
                <span className="atlas-pick-metric-name">{metric.label}</span>
                <span className="atlas-pick-dot" aria-hidden>·</span>
                <span className="atlas-pick-group-name">{group.label}</span>
                <ChevronDown
                    size={13}
                    strokeWidth={2.4}
                    aria-hidden
                    className="atlas-pick-chev"
                    style={{ transform: open ? 'rotate(180deg)' : undefined }}
                />
            </button>

            <div className="atlas-pick-legend">
                {metric.categories.map(c => (
                    <span key={c.label} className="atlas-pick-cat" title={c.label}>
                        <i style={{ background: c.color }} />
                        {c.short}
                    </span>
                ))}
            </div>
            <p className="atlas-pick-source">
                <span className="atlas-pick-source-eyebrow">Source</span>
                <span className="atlas-pick-source-text">{metric.source}</span>
            </p>
        </div>
    );
}
