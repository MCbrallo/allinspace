'use client';

import type { ReactNode } from 'react';

/**
 * IntelCard · the atom of the v4 dossier card-grid.
 *
 * Each top tab renders a fixed grid of IntelCards (2×2, 3×2 or 4×2)
 * with one essential metric / fact per card. Clicking any card
 * opens a `DetailOverlay` with the full context. The grid never
 * scrolls · each card respects its allotted height via `min-height: 0`
 * and the body uses line-clamp for captions.
 *
 * Anatomy:
 *   eyebrow         · uppercase category label
 *   value + unit    · serif headline + tabular unit
 *   tier dots       · optional 1-N progress indicator
 *   caption         · ≤ 2 lines of context
 *   hint            · gold "→" affordance at bottom right
 *
 * Always interactive · the chrome (border + hover) signals the
 * click affordance. The accent class colours the eyebrow + hover
 * border, not the whole card.
 */

export type IntelAccent = 'sky' | 'amber' | 'emerald' | 'violet' | 'rose' | 'slate' | 'gold';

export interface IntelCardProps {
    eyebrow: string;
    value: ReactNode;
    unit?: string;
    /** Optional tier indicator (filled dots out of `tierMax`). */
    tier?: number;
    tierMax?: number;
    caption?: string;
    accent?: IntelAccent;
    hint?: string;
    /** Hover text on the whole card. Added for the cards that show an
     *  absence rather than a figure, where the useful thing to say is why
     *  no number exists and it is far too long for `caption`. */
    title?: string;
    onClick: () => void;
    /** Disable interaction · used for "data not available" stubs
     *  so the grid stays full but the affordance honestly signals
     *  that there's nothing to drill into. */
    disabled?: boolean;
    /** Column span on the parent cardgrid. Default 1 · pass 2 or
     *  more to widen the card (eg the unified Programmes card on
     *  the Capability grid that needs more horizontal room). */
    span?: 1 | 2 | 3;
}

export function IntelCard({
    eyebrow, value, unit, tier, tierMax, caption, accent = 'gold', hint, onClick, disabled, span = 1, title,
}: IntelCardProps) {
    const Tag: 'button' | 'div' = disabled ? 'div' : 'button';
    const styleSpan = span > 1 ? { gridColumn: `span ${span}` } : undefined;
    return (
        <Tag
            className={`pv-intelcard pv-intelcard-${accent}${disabled ? ' pv-intelcard-disabled' : ''}`}
            onClick={disabled ? undefined : onClick}
            title={title}
            style={styleSpan}
            {...(disabled ? {} : { type: 'button' })}
        >
            <p className="pv-intelcard-eyebrow">{eyebrow}</p>
            <div className="pv-intelcard-value-row">
                <span className="pv-intelcard-value">{value}</span>
                {unit && <span className="pv-intelcard-unit">{unit}</span>}
                {tier != null && tierMax != null && (
                    <span className="pv-tier-dots" aria-label={`${tier} of ${tierMax}`} style={{ marginLeft: 8 }}>
                        {Array.from({ length: tierMax }).map((_, i) => (
                            <span key={i} className="pv-tier-dot" data-on={i < tier ? 'true' : undefined} />
                        ))}
                    </span>
                )}
            </div>
            {caption && <p className="pv-intelcard-caption">{caption}</p>}
            {!disabled && (
                <p className="pv-intelcard-hint">{hint ?? '→ View detail'}</p>
            )}
        </Tag>
    );
}
