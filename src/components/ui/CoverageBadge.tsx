'use client';

import './CoverageBadge.css';

/**
 * Coverage badge · the honesty primitive. States openly how many entities
 * of a universe are covered, with a confidence colour. Used at the top of
 * every workspace panel so the platform never silently implies it has
 * data on every country when it does not.
 */

export type Confidence = 'high' | 'medium' | 'low' | 'gap';

export interface CoverageBadgeProps {
    covered: number;
    total: number;
    /** Right hand label, e.g. "of 195 countries", "metrics" */
    label?: string;
    /** Confidence in the underlying dataset. Drives the dot colour. */
    confidence?: Confidence;
    size?: 'sm' | 'md';
    /** Title attribute · long-form explanation shown on hover. */
    tooltip?: string;
    /** Optional click handler (e.g. open methodology). */
    onClick?: () => void;
}

export function CoverageBadge({
    covered, total,
    label = 'covered',
    confidence = 'medium',
    size = 'md',
    tooltip,
    onClick,
}: CoverageBadgeProps) {
    const fraction = total > 0 ? Math.max(0, Math.min(1, covered / total)) : 0;
    const dots = 4;
    const filled = Math.round(fraction * dots);
    const Tag = onClick ? 'button' : 'div';
    return (
        <Tag
            className={`cov-badge cov-${size} cov-conf-${confidence}`}
            title={tooltip ?? `${covered.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} ${label}`}
            onClick={onClick}
            type={onClick ? 'button' : undefined}
        >
            <span className="cov-dots" aria-hidden>
                {Array.from({ length: dots }).map((_, i) => (
                    <span key={i} className={`cov-dot${i < filled ? ' is-on' : ''}`} />
                ))}
            </span>
            <span className="cov-numbers">
                <span className="cov-n">{covered.toLocaleString('en-US')}</span>
                <span className="cov-sep">/</span>
                <span className="cov-t">{total.toLocaleString('en-US')}</span>
            </span>
            {label && <span className="cov-label">{label}</span>}
        </Tag>
    );
}
