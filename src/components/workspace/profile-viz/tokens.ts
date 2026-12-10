/**
 * profile-viz · shared animation + sizing tokens.
 *
 * Kept centralised so every primitive moves to the same cadence,
 * and so a future "design system" swap touches one file.
 */

/** Rise-in transition · used for the first paint of every tile. */
export const RISE_IN = {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] },
};

/** Stagger between sibling tiles · 70 ms feels deliberate without
 *  being slow on a dense grid. */
export const STAGGER_CHILDREN = 0.07;

/** Value-tween · numeric counters interpolate over this duration. */
export const VALUE_TWEEN_MS = 600;

/** Hover lift · subtle scale + shadow elevation. */
export const HOVER_LIFT = {
    scale: 1.015,
    transition: { duration: 0.14, ease: 'easeOut' as const },
};

/** Cross-tab transition · used by AnimatePresence wrappers. */
export const TAB_TRANSITION = {
    initial: { opacity: 0, x: 8 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -4 },
    transition: { duration: 0.24, ease: [0.32, 0, 0.2, 1] as [number, number, number, number] },
};

/** Common card sizes · keep primitives compact so a tab can hold
 *  multiple without scrolling. */
export const SIZES = {
    metricTileMinHeight: 84,
    donutDiameter: 92,
    sparklineWidth: 64,
    sparklineHeight: 18,
    tierBadgeDiameter: 88,
    timelineHeight: 92,
} as const;
