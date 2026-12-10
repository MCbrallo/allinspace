'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { RISE_IN, VALUE_TWEEN_MS } from './tokens';
import Sparkline from './Sparkline';

/**
 * MetricTile · the workhorse primitive of the dossier.
 *
 * Label + value + optional unit + optional delta-vs-region chip +
 * optional inline trend sparkline + source caption. Sized small by
 * default (no `min-height`) so multiple tiles tile densely in a
 * grid without forcing scroll inside the parent tab.
 *
 * Numeric values count up from 0 → target on first paint
 * (skipped under `prefers-reduced-motion`).
 */
export interface MetricTileProps {
    label: string;
    /** Headline value · numbers animate, strings render directly. */
    value: number | string;
    /** Optional unit suffix · "yr", "%", "km", etc. */
    unit?: string;
    /** Delta vs comparison (e.g. regional average). When positive
     *  shows green up-triangle; negative red down-triangle. */
    delta?: { value: number; unit?: string; vs?: string };
    /** Whether higher is better · flips the delta color convention.
     *  Defaults to `true`. */
    higherIsBetter?: boolean;
    /** Inline trend points · drawn as a tiny sparkline next to
     *  the value when present. */
    trend?: number[];
    /** Stroke color for the sparkline. Defaults to violet. */
    trendAccent?: string;
    /** Source citation · italic caption at the bottom. */
    source?: string;
    /** Optional extra footer block (a chip, a pair of words) ·
     *  takes priority over the source if provided. */
    footer?: ReactNode;
    /** When set, the tile is interactive (cursor + hover lift). */
    onClick?: () => void;
    /** When false the rise-in animation is skipped · useful inside
     *  AnimatePresence parents that already orchestrate entry. */
    animateIn?: boolean;
    /** Disable the numeric count-up animation (e.g. when the
     *  value is symbolic, not measurable). */
    animateValue?: boolean;
    /** Pre-formatted display value · when set, this string is
     *  rendered as the headline instead of `value`. Useful for
     *  thousands separators, currency, etc. while the numeric
     *  count-up still runs against `value`. */
    formatValue?: (n: number) => string;
}

export default function MetricTile({
    label, value, unit, delta, higherIsBetter = true,
    trend, trendAccent,
    source, footer,
    onClick,
    animateIn = true,
    animateValue = true,
    formatValue,
}: MetricTileProps) {
    const reduce = useReducedMotion();
    const numeric = typeof value === 'number';
    const display = useCountUp(numeric && animateValue && !reduce ? value : null);
    const shown =
        !numeric ? String(value)
        : formatValue ? formatValue(display ?? value)
        : (display ?? value).toLocaleString('en-US');

    const tile = (
        <motion.div
            className="pv-card"
            data-interactive={onClick ? 'true' : undefined}
            {...(animateIn ? RISE_IN : {})}
            onClick={onClick}
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
            onKeyDown={onClick ? (e) => { if (e.key === 'Enter') onClick(); } : undefined}
        >
            <p className="pv-label">{label}</p>
            <div className="pv-row">
                <span className="pv-value" aria-label={`${label}: ${shown}${unit ? ' ' + unit : ''}`}>
                    {shown}
                    {unit ? <span className="pv-value-unit">{unit}</span> : null}
                </span>
                {trend && trend.length >= 2 && (
                    <Sparkline points={trend} accent={trendAccent ?? '#7C5CE6'} />
                )}
                {delta && <DeltaChip {...delta} higherIsBetter={higherIsBetter} />}
            </div>
            {footer ? footer : source ? <p className="pv-source">{source}</p> : null}
        </motion.div>
    );

    return tile;
}

/* ── Delta chip · sign-colored pill with trending arrow ───────── */
function DeltaChip({
    value, unit, vs, higherIsBetter,
}: {
    value: number;
    unit?: string;
    vs?: string;
    higherIsBetter: boolean;
}) {
    const sign = value > 0.05 ? 'positive' : value < -0.05 ? 'negative' : 'neutral';
    /* Flip sign-to-color if higher is worse for this metric (e.g.
     * gender gap, child mortality). */
    const effectiveSign = !higherIsBetter && sign !== 'neutral'
        ? (sign === 'positive' ? 'negative' : 'positive')
        : sign;
    const Icon = sign === 'positive' ? TrendingUp
        : sign === 'negative' ? TrendingDown
        : Minus;
    return (
        <span
            className="pv-delta"
            data-sign={effectiveSign}
            aria-label={`Change ${value > 0 ? '+' : ''}${value}${unit ?? ''}${vs ? ' vs ' + vs : ''}`}
        >
            <Icon size={10} strokeWidth={2.4} aria-hidden />
            {value > 0 ? '+' : ''}{value.toFixed(value % 1 === 0 ? 0 : 1)}{unit ?? ''}
        </span>
    );
}

/* ── Hook · animated count-up ─────────────────────────────────────
   Returns the interpolated current value, or null when the input
   should render directly (string / animation disabled). */
function useCountUp(target: number | null): number | null {
    const [val, setVal] = useState<number | null>(target);
    useEffect(() => {
        if (target == null) {
            setVal(null);
            return;
        }
        /* For very small / fractional targets skip animation · the
         * "from 0" sweep flickers more than it informs. */
        if (Math.abs(target) < 1) {
            setVal(target);
            return;
        }
        let raf = 0;
        const start = performance.now();
        const from = 0;
        const ease = (t: number) => 1 - Math.pow(1 - t, 3); // cubic-out
        const step = (now: number) => {
            const elapsed = now - start;
            const t = Math.min(1, elapsed / VALUE_TWEEN_MS);
            const v = from + (target - from) * ease(t);
            setVal(v);
            if (t < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [target]);
    return val == null ? null : Math.round(val * 10) / 10;
}
