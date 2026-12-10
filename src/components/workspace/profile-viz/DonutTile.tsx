'use client';

import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { RISE_IN, SIZES } from './tokens';

/**
 * DonutTile · compact pie / donut with animated arc reveal.
 *
 * Defaults to 92 px diameter so two tiles fit a row in a 360 px
 * dossier panel. The dominant segment label sits in the centre.
 * The remaining segments render as legend rows underneath, capped
 * to keep the tile from growing tall (overflow folds into
 * "+N more"). Stroke segments animate by drawing the arc on first
 * paint.
 */
export interface DonutSegment {
    label: string;
    pct: number;    // 0-100; the component normalises if they don't sum to 100
    color: string;
    /** Per-segment hint shown via aria-label on the slice. */
    hint?: string;
}

export interface DonutTileProps {
    label: string;
    segments: DonutSegment[];
    source?: string;
    /** Override the diameter · default 92 px from SIZES. */
    diameter?: number;
    /** Show the dominant segment's percentage in the donut centre.
     *  When false, shows nothing in the centre (cleaner for binary
     *  yes/no splits). Defaults to true. */
    showCenter?: boolean;
    /** Cap the visible legend rows · the rest collapse into a "+N
     *  more" footer. Defaults to 3. */
    maxLegend?: number;
    animateIn?: boolean;
}

export default function DonutTile({
    label, segments, source,
    diameter = SIZES.donutDiameter,
    showCenter = true,
    maxLegend = 3,
    animateIn = true,
}: DonutTileProps) {
    const reduce = useReducedMotion();

    /* Normalise · if percentages don't sum to ~100 (often the case
     * with rounded survey data), scale up so the arcs still cover
     * the full ring. */
    const normalised = useMemo(() => {
        if (!segments.length) return [];
        const sum = segments.reduce((s, x) => s + x.pct, 0);
        if (sum <= 0) return [];
        const k = 100 / sum;
        return segments.map(s => ({ ...s, pctNorm: s.pct * k }));
    }, [segments]);

    /* Arc geometry · single-stroke circle, dasharray per segment. */
    const stroke = Math.max(12, Math.round(diameter * 0.16));
    const r = (diameter - stroke - 4) / 2; // inset for stroke + breathing
    const cx = diameter / 2;
    const cy = diameter / 2;
    const circumference = 2 * Math.PI * r;

    /* Lay out the segments by computing a running offset around
     * the ring. The first segment starts at the 12 o'clock position
     * (rotate -90deg in the wrapping g). */
    let acc = 0;
    const arcs = normalised.map((seg, i) => {
        const len = (seg.pctNorm / 100) * circumference;
        const arc = {
            ...seg,
            i,
            len,
            offset: acc,
        };
        acc += len;
        return arc;
    });

    const dominant = normalised.length
        ? [...normalised].sort((a, b) => b.pctNorm - a.pctNorm)[0]
        : null;

    const visibleLegend = normalised.slice(0, maxLegend);
    const hiddenCount = Math.max(0, normalised.length - maxLegend);

    return (
        <motion.div className="pv-card pv-donut" {...(animateIn ? RISE_IN : {})}>
            <p className="pv-label">{label}</p>
            {normalised.length === 0 ? (
                <p className="pv-empty">No breakdown available</p>
            ) : (
                <>
                    <div className="pv-donut-row">
                        <svg
                            width={diameter}
                            height={diameter}
                            viewBox={`0 0 ${diameter} ${diameter}`}
                            role="img"
                            aria-label={`${label} breakdown`}
                            className="pv-donut-svg"
                        >
                            <g transform={`rotate(-90 ${cx} ${cy})`}>
                                {/* Background ring · ensures the donut reads
                                    as a shape even before the segments draw. */}
                                <circle
                                    cx={cx} cy={cy} r={r}
                                    fill="none"
                                    stroke="var(--panel-2)"
                                    strokeWidth={stroke}
                                />
                                {arcs.map(a => (
                                    <motion.circle
                                        key={a.i}
                                        cx={cx} cy={cy} r={r}
                                        fill="none"
                                        stroke={a.color}
                                        strokeWidth={stroke}
                                        strokeLinecap="butt"
                                        strokeDasharray={`${a.len} ${circumference}`}
                                        strokeDashoffset={-a.offset}
                                        initial={reduce ? { opacity: 1 } : { opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ duration: 0.45, delay: 0.08 + 0.06 * a.i, ease: [0.32, 0, 0.2, 1] }}
                                        aria-label={a.hint ?? `${a.label} ${a.pctNorm.toFixed(0)}%`}
                                    />
                                ))}
                            </g>
                            {showCenter && dominant && (
                                <text
                                    x={cx}
                                    y={cy + 4}
                                    textAnchor="middle"
                                    fontFamily="var(--serif)"
                                    fontSize={diameter * 0.22}
                                    fontWeight={500}
                                    fill="var(--navy)"
                                >
                                    {Math.round(dominant.pctNorm)}%
                                </text>
                            )}
                        </svg>
                        <ul className="pv-donut-legend">
                            {visibleLegend.map(seg => (
                                <li key={seg.label}>
                                    <span
                                        className="pv-donut-swatch"
                                        style={{ background: seg.color }}
                                        aria-hidden
                                    />
                                    <span className="pv-donut-legend-l">{seg.label}</span>
                                    <span className="pv-donut-legend-v">{seg.pct.toFixed(0)}%</span>
                                </li>
                            ))}
                            {hiddenCount > 0 && (
                                <li className="pv-donut-more">
                                    +{hiddenCount} more
                                </li>
                            )}
                        </ul>
                    </div>
                </>
            )}
            {source && <p className="pv-source">{source}</p>}
        </motion.div>
    );
}
