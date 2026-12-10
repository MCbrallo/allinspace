'use client';

import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { SIZES } from './tokens';

/**
 * Sparkline · 64×18 inline trend line.
 *
 * The smallest of the primitives. A single SVG path with an optional
 * area fill. Animates by drawing the line on first paint
 * (stroke-dasharray trick) and skipping the animation when the OS
 * asks for reduced motion. Used inside `MetricTile` for the trend
 * micro-chart, and stand-alone wherever a stat needs context.
 */
export interface SparklineProps {
    points: number[];
    /** Stroke color · defaults to the brand violet. */
    accent?: string;
    /** Add a soft area fill beneath the line. */
    area?: boolean;
    /** Overrides for non-default sizing. */
    width?: number;
    height?: number;
    /** Optional dot at the LAST point, used to draw the eye to
     *  "where we are now". */
    showLastDot?: boolean;
    className?: string;
}

export default function Sparkline({
    points,
    accent = '#7C5CE6',
    area = false,
    width = SIZES.sparklineWidth,
    height = SIZES.sparklineHeight,
    showLastDot = true,
    className,
}: SparklineProps) {
    const reduce = useReducedMotion();

    /* Build the path once · single useMemo, no re-allocs on hover. */
    const path = useMemo(() => {
        if (!points || points.length < 2) return null;
        const min = Math.min(...points);
        const max = Math.max(...points);
        const range = max - min || 1;
        /* Inset 2 px so the stroke doesn't clip on the top/bottom
         * edges of the viewBox. */
        const pad = 2;
        const w = width - pad * 2;
        const h = height - pad * 2;
        const step = points.length > 1 ? w / (points.length - 1) : 0;
        let d = '';
        points.forEach((v, i) => {
            const x = pad + i * step;
            const y = pad + h - ((v - min) / range) * h;
            d += i === 0 ? `M ${x.toFixed(2)} ${y.toFixed(2)}` : ` L ${x.toFixed(2)} ${y.toFixed(2)}`;
        });
        const last = points[points.length - 1];
        const lastX = pad + (points.length - 1) * step;
        const lastY = pad + h - ((last - min) / range) * h;
        const areaD = d + ` L ${lastX.toFixed(2)} ${(pad + h).toFixed(2)} L ${pad} ${(pad + h).toFixed(2)} Z`;
        return { d, areaD, lastX, lastY };
    }, [points, width, height]);

    if (!path) {
        return (
            <svg
                className={className}
                width={width}
                height={height}
                role="img"
                aria-label="Sparkline · no data"
            />
        );
    }

    return (
        <svg
            className={className}
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Sparkline trend"
        >
            {area && (
                <motion.path
                    d={path.areaD}
                    fill={accent}
                    fillOpacity={0.10}
                    initial={reduce ? { opacity: 1 } : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6, delay: 0.2 }}
                />
            )}
            <motion.path
                d={path.d}
                fill="none"
                stroke={accent}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={reduce ? { pathLength: 1 } : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.9, ease: [0.32, 0, 0.2, 1] }}
            />
            {showLastDot && (
                <motion.circle
                    cx={path.lastX}
                    cy={path.lastY}
                    r={2.4}
                    fill={accent}
                    stroke="#FFFFFF"
                    strokeWidth={1}
                    initial={reduce ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.3, delay: 0.85 }}
                />
            )}
        </svg>
    );
}
