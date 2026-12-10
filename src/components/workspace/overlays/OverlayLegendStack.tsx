'use client';

import { useEffect, useRef } from 'react';
import { useWorkspace } from '../workspaceStore';
import { OVERLAYS, type OverlayLegend } from './registry';

/**
 * Map corner legend stack · renders a single floating chip for the
 * currently active paint overlay (if it declares a `legend` in the
 * registry). Speaks to a property of the WHOLE MAP (the colour ramp
 * currently painted), not a property of one country · that is why it
 * lives at the map level rather than in the country dossier card.
 *
 * v2 · the stack collapsed to "zero or one chip" since only one
 * overlay paints at a time. Shape kept as a stack for future
 * comparison / picture-in-picture flows.
 */
export default function OverlayLegendStack() {
    const { activePaint } = useWorkspace();
    const boxRef = useRef<HTMLDivElement>(null);
    const cfg = activePaint ? OVERLAYS[activePaint] : null;
    const shown = !!cfg?.legend;

    /* Publish the key's height, the way the consent banner, the Atlas metric
     * picker and the Earth observation legend already do.
     *
     * On a desktop the key sits in a corner of a wide map and meets nothing.
     * On the compact shell every piece of chrome is stacked against the top
     * edge of the sheet, and the one directly above this is the zoom cluster,
     * which was landing on the colour bands. Measured rather than assumed,
     * because the number of bands is per metric and the row wraps or scrolls
     * by width. Removed when the key is not on screen, so the calc that reads
     * it falls back to zero. */
    useEffect(() => {
        const root = document.documentElement;
        const el = boxRef.current;
        if (!shown || !el) { root.style.removeProperty('--ws-legend-h'); return; }
        const ro = new ResizeObserver(() => {
            root.style.setProperty('--ws-legend-h', `${Math.ceil(el.getBoundingClientRect().height) + 10}px`);
        });
        ro.observe(el);
        return () => { ro.disconnect(); root.style.removeProperty('--ws-legend-h'); };
    }, [shown]);

    if (!cfg?.legend) return null;

    return (
        <div className="ws-legend-stack" ref={boxRef} aria-label="Active overlay legend">
            <LegendChip legend={cfg.legend} accent={cfg.accent} />
        </div>
    );
}

function LegendChip({ legend, accent }: { legend: OverlayLegend; accent: string }) {
    return (
        <div className="ws-legend-chip" style={{ borderTopColor: accent }}>
            <p className="ws-legend-chip-title">{legend.title}</p>
            <ol className="ws-legend-chip-tiers">
                {legend.tiers.map(t => (
                    <li key={t.label}>
                        <i style={{ background: t.color }} aria-hidden />
                        <span>{t.label}</span>
                    </li>
                ))}
                {legend.noData && (
                    <li className="ws-legend-chip-nodata">
                        <i style={{ background: legend.noData }} aria-hidden />
                        <span>No data</span>
                    </li>
                )}
            </ol>
        </div>
    );
}
