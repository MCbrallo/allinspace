'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { RISE_IN, SIZES } from './tokens';

/**
 * TierBadge · hero badge for tier 1-5 (or any small ordinal).
 *
 * Used by Capability tier (1 Leading → 5 Minimal), RSF press
 * freedom tier, Budget tier · anywhere a country sits on a
 * 5-class ramp and we want the tier to read as the centrepiece.
 * The ring fills proportionally to tier strength · tier 1 is a
 * full ring, tier 5 is the empty-most.
 */
export interface TierBadgeProps {
    /** 1-based tier value · 1 is the top tier, higher numbers are
     *  lower tiers (matches our SEQ_GREEN convention). */
    tier: number;
    /** Total number of tiers · default 5. */
    of?: number;
    /** Short word for the tier · "Leading", "Major", "Emerging". */
    label: string;
    /** Optional eyebrow over the badge (e.g. "Space capability"). */
    caption?: string;
    /** Color palette for the ring · provide 5 hex strings matching
     *  the tier order so the badge picks the right one. */
    palette?: string[];
    /** Override diameter · default 88 px. */
    diameter?: number;
    source?: string;
    animateIn?: boolean;
}

const DEFAULT_PALETTE = ['#00441B', '#238B45', '#74C476', '#BAE4B3', '#E0F3DB'];

export default function TierBadge({
    tier, of = 5, label, caption,
    palette = DEFAULT_PALETTE,
    diameter = SIZES.tierBadgeDiameter,
    source,
    animateIn = true,
}: TierBadgeProps) {
    const reduce = useReducedMotion();

    const safeTier = Math.max(1, Math.min(of, tier));
    const color = palette[Math.min(palette.length - 1, safeTier - 1)] ?? palette[0];

    /* Ring fraction · tier 1 = full ring (1.0), tier 5 = small
     * sliver (0.2). The progression conveys "more programme is
     * more ring", which matches the visual mass of the badge. */
    const fraction = (of - (safeTier - 1)) / of;
    const r = (diameter - 14) / 2;
    const cx = diameter / 2;
    const cy = diameter / 2;
    const circumference = 2 * Math.PI * r;
    const stroke = 10;

    return (
        <motion.div className="pv-card pv-tierbadge" {...(animateIn ? RISE_IN : {})}>
            {caption ? <p className="pv-label">{caption}</p> : null}
            <div className="pv-tierbadge-row">
                <svg
                    width={diameter}
                    height={diameter}
                    viewBox={`0 0 ${diameter} ${diameter}`}
                    role="img"
                    aria-label={`${label} (tier ${safeTier} of ${of})`}
                    className="pv-tierbadge-svg"
                >
                    <g transform={`rotate(-90 ${cx} ${cy})`}>
                        <circle
                            cx={cx} cy={cy} r={r}
                            fill="none"
                            stroke="var(--panel-2)"
                            strokeWidth={stroke}
                        />
                        <motion.circle
                            cx={cx} cy={cy} r={r}
                            fill="none"
                            stroke={color}
                            strokeWidth={stroke}
                            strokeLinecap="round"
                            strokeDasharray={`${fraction * circumference} ${circumference}`}
                            initial={reduce ? { strokeDashoffset: 0, opacity: 1 } : { strokeDashoffset: circumference, opacity: 0 }}
                            animate={{ strokeDashoffset: 0, opacity: 1 }}
                            transition={{ duration: 0.85, ease: [0.32, 0, 0.2, 1], delay: 0.05 }}
                        />
                    </g>
                    <text
                        x={cx}
                        y={cy - 4}
                        textAnchor="middle"
                        fontFamily="var(--serif)"
                        fontSize={diameter * 0.32}
                        fontWeight={500}
                        fill="var(--navy)"
                    >
                        {safeTier}
                    </text>
                    <text
                        x={cx}
                        y={cy + 18}
                        textAnchor="middle"
                        fontFamily="var(--sans)"
                        fontSize={diameter * 0.10}
                        fontWeight={700}
                        letterSpacing="0.12em"
                        fill="var(--ink-faint)"
                    >
                        TIER
                    </text>
                </svg>
                <div className="pv-tierbadge-body">
                    <p className="pv-tierbadge-label">{label}</p>
                    <p className="pv-tierbadge-scale">
                        {Array.from({ length: of }, (_, i) => (
                            <span
                                key={i}
                                className="pv-tierbadge-pip"
                                data-here={i === safeTier - 1 || undefined}
                                style={{ background: i === safeTier - 1 ? color : 'var(--line)' }}
                                aria-hidden
                            />
                        ))}
                    </p>
                </div>
            </div>
            {source && <p className="pv-source">{source}</p>}
        </motion.div>
    );
}
