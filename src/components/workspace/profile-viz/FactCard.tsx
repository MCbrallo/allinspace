'use client';

import type { ReactNode } from 'react';

/**
 * FactCard · the atom of the v3 design system.
 *
 * Compact tile that exposes one number with its context: eyebrow
 * label + serif value + inline delta + (optional) caption + source.
 * Drops onto the canonical 12-col grid via the `col` prop, which
 * resolves to a `pv-c<N>` span helper class.
 *
 * Rules:
 *  · `value` is the primary number; `unit` is the trailing token.
 *    Accepts `ReactNode` so callers can colour or annotate the
 *    value inline (eg the press-freedom tier coloured by band).
 *  · `delta` is a magnitude vs the regional or world peer; the
 *    direction is computed from its sign. Use `deltaCaption` to
 *    explain what the delta references (eg "vs Africa").
 *  · `caption` is one ≤15-word line of context. Longer copy belongs
 *    in the body, not the card.
 */

export type FactCardCol = 2 | 3 | 4 | 5 | 6 | 8 | 12;

export type FactCardSource = string | { label: string; url: string };

export interface FactCardProps {
    eyebrow: string;
    value: ReactNode;
    unit?: string;
    delta?: number | null;
    deltaCaption?: string;
    caption?: ReactNode;
    source?: FactCardSource;
    col?: FactCardCol;
    /** When set, the card becomes interactive · cursor: pointer, hover
     *  state and click triggers the handler. Used eg by Infrastructure
     *  cards (Ground stations, Launch centres) to open a map overlay
     *  with the geolocated assets. */
    onClick?: () => void;
    /** When `onClick` is set, this short hint shows in the bottom
     *  right of the card (a small "→ View on map" affordance). */
    onClickHint?: string;
}

const fmtDelta = (d: number): string => {
    const v = Math.abs(d);
    const f = v < 10 ? v.toFixed(1) : v.toFixed(0);
    return `${d >= 0 ? '▲' : '▼'}${f}`;
};

export function FactCard({
    eyebrow, value, unit, delta, deltaCaption, caption, source, col = 3,
    onClick, onClickHint,
}: FactCardProps) {
    const hasDelta = delta != null && isFinite(delta) && Math.abs(delta) >= 0.1;
    const dir = !hasDelta ? 'flat' : delta >= 0 ? 'up' : 'down';
    const interactive = typeof onClick === 'function';

    const inner = (
        <>
            <p className="pv-fact-eyebrow">{eyebrow}</p>
            <div className="pv-fact-value-row">
                <span className="pv-fact-value">{value}</span>
                {unit && <span className="pv-fact-unit">{unit}</span>}
                {hasDelta && (
                    <span
                        className="pv-fact-delta"
                        data-dir={dir}
                        title={deltaCaption ? `${delta! >= 0 ? '+' : ''}${delta!.toFixed(1)} ${deltaCaption}` : undefined}
                    >
                        {fmtDelta(delta!)}
                        {deltaCaption ? ` ${deltaCaption}` : ''}
                    </span>
                )}
            </div>
            {caption && <p className="pv-fact-caption">{caption}</p>}
            {source && (
                <p className="pv-fact-source">
                    {typeof source === 'string' ? source : (
                        <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="pv-src-link"
                            onClick={e => e.stopPropagation()}
                        >
                            {source.label}
                        </a>
                    )}
                </p>
            )}
            {interactive && onClickHint && (
                <p className="pv-fact-hint">→ {onClickHint}</p>
            )}
        </>
    );

    if (interactive) {
        return (
            <button
                type="button"
                className={`pv-fact pv-fact-interactive pv-c${col}`}
                onClick={onClick}
            >
                {inner}
            </button>
        );
    }
    return (
        <div className={`pv-fact pv-c${col}`}>
            {inner}
        </div>
    );
}
