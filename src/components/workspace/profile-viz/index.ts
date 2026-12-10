/**
 * profile-viz · barrel export.
 *
 * Consumers (CountryDetail layouts, the dev harness route) import
 * from `@/components/workspace/profile-viz` instead of reaching
 * into individual files. Keeps the public surface tight as the
 * primitive set grows.
 */

export { default as MetricTile, type MetricTileProps } from './MetricTile';
export { default as DonutTile, type DonutTileProps, type DonutSegment } from './DonutTile';
export { default as TierBadge, type TierBadgeProps } from './TierBadge';
export { default as Sparkline, type SparklineProps } from './Sparkline';

/* v3 design system · 12-col grid + fact-first vocabulary. */
export { FactCard, type FactCardProps, type FactCardCol } from './FactCard';
export { ComparisonBar, type ComparisonBarProps, type ComparisonSeries } from './ComparisonBar';
export { NoteCard, type NoteCardProps } from './NoteCard';
export { InfraMapOverlay, type InfraMapOverlayProps, type InfraPin } from './InfraMapOverlay';
export { DetailOverlay, type DetailOverlayProps } from './DetailOverlay';
export { IntelCard, type IntelCardProps, type IntelAccent } from './IntelCard';

export * from './tokens';
