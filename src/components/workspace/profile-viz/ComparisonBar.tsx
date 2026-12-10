'use client';

/**
 * ComparisonBar · the country-vs-peers visualisation.
 *
 * Three horizontal bars stacked vertically, scaled to the largest
 * of the three values so the visual reads as "relative to the
 * tallest peer". Country uses navy, region uses gold, world uses
 * ink-faint · the same colour vocabulary as the FactCard delta.
 *
 * If a peer value is missing it's omitted entirely · no half-empty
 * rows. The bar is the data; absent data = absent row.
 */

import type { FactCardCol } from './FactCard';

export interface ComparisonSeries {
    label: string;
    value: number | null | undefined;
}

export interface ComparisonBarProps {
    eyebrow: string;
    unit?: string;
    country: ComparisonSeries;
    region?: ComparisonSeries;
    world?: ComparisonSeries;
    source?: string;
    col?: FactCardCol;
    /** Precision for the rendered numeric value · default 1 decimal */
    precision?: number;
}

type Row = { series: 'country' | 'region' | 'world'; label: string; value: number };

export function ComparisonBar({
    eyebrow, unit, country, region, world, source, col = 6, precision = 1,
}: ComparisonBarProps) {
    const rows: Row[] = [
        country.value != null && isFinite(country.value) ? { series: 'country' as const, label: country.label, value: country.value } : null,
        region?.value  != null && isFinite(region.value)  ? { series: 'region'  as const, label: region.label,  value: region.value  } : null,
        world?.value   != null && isFinite(world.value)   ? { series: 'world'   as const, label: world.label,   value: world.value   } : null,
    ].filter((r): r is Row => r !== null);

    if (rows.length === 0) return null;

    const max = Math.max(...rows.map(r => r.value));
    const fmt = (v: number) => `${v.toFixed(precision)}${unit ? ` ${unit}` : ''}`;

    return (
        <div className={`pv-cmp pv-c${col}`}>
            <p className="pv-cmp-eyebrow">{eyebrow}</p>
            <div className="pv-cmp-rows">
                {rows.map(r => (
                    <div key={r.series} className="pv-cmp-row" data-series={r.series}>
                        <span className="pv-cmp-row-label">{r.label}</span>
                        <div className="pv-cmp-row-track">
                            <div
                                className="pv-cmp-row-fill"
                                data-series={r.series}
                                style={{ width: `${Math.max(0, Math.min(100, (r.value / max) * 100))}%` }}
                            />
                        </div>
                        <span className="pv-cmp-row-value">{fmt(r.value)}</span>
                    </div>
                ))}
            </div>
            {source && <p className="pv-cmp-source">{source}</p>}
        </div>
    );
}
