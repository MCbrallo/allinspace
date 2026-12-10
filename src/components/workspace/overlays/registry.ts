/**
 * Overlay registry
 *
 * Each entry describes one of the lenses the user can paint on the
 * map. Today only the `polygonCapColor` slot is registry driven
 * (extracted out of WorkspaceGlobe's big inline switch on `mode`).
 * Particles / markers / rings / texture stay where they are for now ·
 * their refactor lands in B2.2.3 along with the rail flip, where
 * combinability actually starts to matter for them.
 *
 * Z order resolution · the Globe iterates active overlays by zOrder
 * descending. The first overlay whose `polygonCapColor` returns a non
 * null value wins for that iso. Lets the Treaty mask (future) sit on
 * top of the Budget choropleth without erasing the budget tint on non
 * signatories · the mask returns null for them and falls through.
 *
 * Always on layers (selected country violet tint + halo ring) are
 * baked into WorkspaceGlobe at a higher priority than any overlay can
 * declare · see B1.1 commit aa901a6.
 */

import type { OverlayId } from '../workspaceStore';
import type { Weights, DimensionKey, CountryScore } from '@/lib/jurisdiction';
import { metricColor, getCategory } from '../metrics';
import { viewScore, scoreColour, NO_DATA_FILL } from '../jurisdictionScores';
import { budgetFor, TIER_COLOR, TIER_LABEL, BUDGET_NO_DATA } from '@/lib/budgetData';
import type { TreatyStatus } from '@/lib/treatyTypes';

/* The registry intentionally does NOT pull `scoreJurisdictions` ·
 * the Globe memoises jScores at its own level and passes the resolved
 * Map into the PaintContext so the registry's polygonCapColor stays
 * cheap (no per iso compute pass). */

/** Visual kind of an overlay · purely a hint for the legend renderer
 *  and the rail UI (e.g. icon, label suffix). Does not affect paint
 *  behaviour, which is driven by the `slots` array below. */
export type OverlayKind = 'choropleth' | 'particle' | 'marker' | 'mask' | 'texture' | 'rings';

/** Which paint slot the overlay touches. An overlay may touch several
 *  (e.g. a choropleth also affects polygonStroke when emphasising
 *  hover) but for B2.2.2 only `polygonCap` is registry driven. */
export type PaintSlot = 'polygonCap' | 'polygonStroke' | 'particle' | 'marker' | 'texture' | 'rings';

/** Everything an overlay's paint function needs to render its
 *  contribution to a given iso3. Built once per paint cycle by the
 *  Globe and passed into every overlay in the active set. */
export interface PaintContext {
    /** ISO3 of the country currently hovered (or null). */
    hover: string | null;
    /** ISO3 of the country currently selected (single value). */
    selectedIso: string | null;
    /** Set of selected countries (single + compare picks). */
    selectedIsos: Set<string>;
    /** The Info overlay's chosen metric (used by Info overlay only). */
    activeMetric: string;
    /** Jurisdiction scoring weights (used by Policy overlay only). */
    weights: Weights;
    /** Whether the policy choropleth paints the weighted total or a
     *  single dimension. */
    jurisdictionView: 'total' | DimensionKey;
    /** Precomputed jurisdiction scores · memoised at the Globe level
     *  to avoid recomputing on every iso paint call. Built from
     *  `scoreJurisdictions(weights)`. */
    jScores: Map<string, CountryScore>;
    /** Which overlay paints country fills, if any. v2 collapsed from
     *  `Set<OverlayId>` (combinable) to a singular value · only one
     *  paint at a time, driven by the active tool. Null means clean
     *  basemap. */
    activePaint: OverlayId | null;
    /** ISO3 → count of payloads in orbit · used by the Satellite
     *  density overlay's choropleth. Empty until the SATCAT fetch
     *  resolves; overlays paint a no-data swatch in the interim. */
    satByIso: Map<string, number>;
    /** Slug of the international instrument the Treaty mask paints
     *  signatories of · null when no treaty is selected. */
    treatyMaskId: string | null;
    /** ISO3 → status for the currently selected treaty (ratified,
     *  signed_only or no/missing). Empty when no treaty selected. */
    treatyStatus: Map<string, TreatyStatus>;
    /** ISO3 → company count · used by the Companies overlay's
     *  choropleth. Empty until the company-by-country aggregation
     *  resolves; overlays paint a no-data swatch in the interim. */
    companiesByIso: Map<string, number>;
}

/** Legend descriptor for an overlay · the data the OverlayLegendStack
 *  reads to render a small floating chip on the map while the overlay
 *  is active. `tiers` is the colour ramp from low to high; `noData`
 *  is rendered as a final desaturated swatch when present. */
export interface OverlayLegend {
    /** Title shown at the top of the chip. */
    title: string;
    /** Discrete colour stops with labels. Two to six is the comfortable
     *  range · longer ramps should be folded or use a gradient swatch. */
    tiers: { color: string; label: string }[];
    /** Optional grey swatch labelled "No data" appended at the end. */
    noData?: string;
}

/** Per overlay configuration · the registry's row shape. */
export interface OverlayConfig {
    id: OverlayId;
    label: string;
    /** Tone colour used by the rail toggle and the legend chip. Same
     *  alphabet as the existing department TONE_COLOR palette. */
    accent: string;
    kind: OverlayKind;
    slots: PaintSlot[];
    /** Higher number paints on top when multiple overlays target the
     *  same slot. */
    zOrder: number;
    /** Compute the cap color for one iso, or return null to let the
     *  next overlay in the stack take over. Missing function means
     *  the overlay does not paint polygon caps. */
    polygonCapColor?: (iso: string, ctx: PaintContext) => string | null;
    /** Optional legend descriptor · when present the OverlayLegendStack
     *  renders a chip whenever this overlay is in activeOverlays.
     *  Overlays that own a richer dedicated UI (Info's LegendBar,
     *  Policy's score bar) leave this empty and keep that UI. */
    legend?: OverlayLegend;
}

/* Helper · tier fill ramp shared by Policy and Budgets overlays.
 * Extracted here so each overlay's polygonCapColor stays a single
 * expression. */
function tierFill(hex: string, hasData: boolean, iso: string, ctx: PaintContext): string {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    let a = hasData ? 0.85 : 0.22;
    if (iso === ctx.hover) a = Math.min(1, a + 0.12);
    if (ctx.selectedIsos.has(iso)) a = 1;
    return `rgba(${r},${g},${b},${a})`;
}

/* Treaty mask · two colour states (ratified, signed only) plus a
 * neutral fall through for non signatories. The mask sits on a HIGH
 * zOrder (200) so it paints on top of every choropleth, then non
 * signatories return null and the lower overlay paints through. The
 * three colours echo the policy/maturity warm palette so a Treaty +
 * Policy composition reads as related layers, not competing ones. */
const TREATY_RATIFIED = '#5B7C3E';   // deep moss · firm commitment
const TREATY_SIGNED = '#C19A35';     // amber · signed without ratification
const TREATY_NONE_HOVER = 'rgba(150,156,168,0.32)';

/* Satellite density · rose ramp, distinct from the violet (Budgets)
 * and amber (Policy) palettes so a composed map reads each overlay
 * separately. Fixed bins on count so the legend stays stable across
 * the SATCAT cache refresh cycle. */
export const SAT_DENSITY_TIERS = [
    { min: 1000, color: '#7E2240', label: 'Major (1000+)' },
    { min: 100,  color: '#B0395E', label: 'Significant (100-999)' },
    { min: 10,   color: '#D67390', label: 'Active (10-99)' },
    { min: 1,    color: '#F0BFCD', label: 'Few (1-9)' },
] as const;
const SAT_DENSITY_NO_DATA = '#E8E6E1';

function satDensityColor(count: number): { color: string; hasData: boolean } {
    if (count <= 0) return { color: SAT_DENSITY_NO_DATA, hasData: false };
    for (const t of SAT_DENSITY_TIERS) {
        if (count >= t.min) return { color: t.color, hasData: true };
    }
    return { color: SAT_DENSITY_NO_DATA, hasData: false };
}

/* Companies count · plum ramp, distinct from the Budgets violet (it
 * shares a hue family but stays bluer / cooler) and the rose ramp of
 * Satellites. Tier breakpoints match the dataset distribution · most
 * countries with companies sit in the 1-9 band, hubs (USA, GBR, etc)
 * carry 50+. The legend is stable because the bins are fixed. */
export const COMPANIES_DENSITY_TIERS = [
    { min: 50, color: '#4A2570', label: 'Hub (50+)' },
    { min: 20, color: '#7E47B0', label: 'Major (20-49)' },
    { min: 5,  color: '#B084D6', label: 'Active (5-19)' },
    { min: 1,  color: '#DED0EE', label: 'Few (1-4)' },
] as const;
const COMPANIES_NO_DATA = '#E8E6E1';

function companiesDensityColor(count: number): { color: string; hasData: boolean } {
    if (count <= 0) return { color: COMPANIES_NO_DATA, hasData: false };
    for (const t of COMPANIES_DENSITY_TIERS) {
        if (count >= t.min) return { color: t.color, hasData: true };
    }
    return { color: COMPANIES_NO_DATA, hasData: false };
}

/* Sticky baseline tint · the faint hover / non hover overlay applied
 * when no overlay paints (the photoreal blue marble texture peeks
 * through). Returned by `resolvePolygonCap` when every active overlay
 * returns null. */
const BASELINE_HOVER = 'rgba(180,180,200,0.18)';
const BASELINE_REST = 'rgba(180,180,200,0.05)';

export const OVERLAYS: Record<OverlayId, OverlayConfig> = {
    info: {
        id: 'info',
        label: 'Information',
        accent: '#1F3A6B',
        kind: 'choropleth',
        slots: ['polygonCap'],
        zOrder: 100,
        polygonCapColor: (iso, ctx) => {
            return metricColor(
                ctx.activeMetric,
                getCategory(iso, ctx.activeMetric),
                iso === ctx.hover,
                ctx.selectedIsos.has(iso),
            );
        },
    },

    policy: {
        id: 'policy',
        label: 'Policy maturity',
        accent: '#7C5CE6',
        kind: 'choropleth',
        slots: ['polygonCap'],
        zOrder: 120,
        polygonCapColor: (iso, ctx) => {
            const s = viewScore(ctx.jScores.get(iso), ctx.jurisdictionView);
            return s == null
                ? tierFill(NO_DATA_FILL, false, iso, ctx)
                : tierFill(scoreColour(s), true, iso, ctx);
        },
        /* Five stops sampled from the continuous scoreColour ramp ·
         * mid band values so each swatch reads as the centre of its
         * bracket. The grey tail is the honest "no scored legal
         * profile" state, not a zero score. */
        legend: {
            title: 'Jurisdiction readiness',
            tiers: [
                { color: scoreColour(90), label: '80 to 100' },
                { color: scoreColour(70), label: '60 to 79' },
                { color: scoreColour(50), label: '40 to 59' },
                { color: scoreColour(30), label: '20 to 39' },
                { color: scoreColour(10), label: 'Under 20' },
            ],
            noData: NO_DATA_FILL,
        },
    },

    budgets: {
        id: 'budgets',
        label: 'Government budgets',
        accent: '#1B5E3F',
        kind: 'choropleth',
        slots: ['polygonCap'],
        zOrder: 110,
        polygonCapColor: (iso, ctx) => {
            const b = budgetFor(iso);
            return tierFill(b ? TIER_COLOR[b.tier] : BUDGET_NO_DATA, !!b, iso, ctx);
        },
        /* Tier ramp · dark violet (Leading) to pale violet (Emerging),
         * with a desaturated grey for the no data fallback. The labels
         * mirror TIER_LABEL but trimmed to the discriminator word so the
         * chip fits in the corner. */
        legend: {
            title: 'Annual government space budget',
            tiers: [
                { color: TIER_COLOR.leading,    label: TIER_LABEL.leading },
                { color: TIER_COLOR.major,      label: TIER_LABEL.major },
                { color: TIER_COLOR.developing, label: TIER_LABEL.developing },
                { color: TIER_COLOR.emerging,   label: TIER_LABEL.emerging },
            ],
            noData: BUDGET_NO_DATA,
        },
    },

    treaty: {
        id: 'treaty',
        label: 'Treaty membership',
        accent: '#5B7C3E',
        kind: 'mask',
        slots: ['polygonCap'],
        /* Highest zOrder among the day to day overlays · the mask is
         * meant to read AS A MASK on top of any choropleth. Non
         * signatories return null and the underlying overlay paints
         * through. */
        zOrder: 200,
        polygonCapColor: (iso, ctx) => {
            if (!ctx.treatyMaskId) return null;
            const status = ctx.treatyStatus.get(iso);
            if (status === 'ratified') return tierFill(TREATY_RATIFIED, true, iso, ctx);
            if (status === 'signed_only') return tierFill(TREATY_SIGNED, true, iso, ctx);
            /* Non signatories · hover lifts a faint scrim so the
             * country still reads as interactive without competing
             * with the highlighted signatories. */
            return iso === ctx.hover ? TREATY_NONE_HOVER : null;
        },
        legend: {
            title: 'Treaty membership',
            tiers: [
                { color: TREATY_RATIFIED, label: 'Ratified' },
                { color: TREATY_SIGNED,   label: 'Signed only' },
            ],
        },
    },

    /* The 'briefing' paint was removed in F2a.2 · it was registered
     * but unreachable (no producer ever set activePaint to it; the
     * Briefing tool's pins key off activeTool, and its flat map
     * backdrop now does too · see useMapPaintContext.briefingOn). */

    /* Satellites · particles in orbit AND a density choropleth on
     * the country fill. The choropleth uses a rose ramp distinct from
     * Budgets (violet) and Policy (amber) so a composed map reads
     * each overlay separately. The particles continue to render
     * regardless of the cap colour resolution. */
    satellites: {
        id: 'satellites',
        label: 'Satellites',
        accent: '#7E2240',
        kind: 'particle',
        slots: ['polygonCap', 'particle'],
        /* Below Budgets (110) and Policy (120) so when those are also
         * active the heavier datasets paint on top, satellites still
         * paint through where they sit alone. */
        zOrder: 95,
        polygonCapColor: (iso, ctx) => {
            const count = ctx.satByIso.get(iso) ?? 0;
            const { color, hasData } = satDensityColor(count);
            return tierFill(color, hasData, iso, ctx);
        },
        legend: {
            title: 'Satellites in orbit by owner',
            tiers: SAT_DENSITY_TIERS.map(t => ({ color: t.color, label: t.label })),
            noData: SAT_DENSITY_NO_DATA,
        },
    },
    /* Companies · markers at country centroids AND a count
     * choropleth on the country fill. The markers keep showing the
     * "where are the firms physically" question; the choropleth
     * answers "which countries host how many" without forcing the
     * user to count flag badges. */
    companies: {
        id: 'companies',
        label: 'Companies',
        accent: '#4A2570',
        kind: 'marker',
        slots: ['polygonCap', 'marker'],
        /* Below Budgets / Policy but above Satellites · two violet
         * choropleths competing for the same iso is rare in practice
         * because Budgets data covers the heavyweight spenders and
         * Companies data covers the ecosystem countries. */
        zOrder: 105,
        polygonCapColor: (iso, ctx) => {
            const count = ctx.companiesByIso.get(iso) ?? 0;
            const { color, hasData } = companiesDensityColor(count);
            return tierFill(color, hasData, iso, ctx);
        },
        legend: {
            title: 'Companies by host country',
            tiers: COMPANIES_DENSITY_TIERS.map(t => ({ color: t.color, label: t.label })),
            noData: COMPANIES_NO_DATA,
        },
    },
    /* Earth Observation · the only `texture` kind overlay. Replaces
     * the globe's base imagery with a GIBS WMTS layer chosen by the
     * user in EoPanel (state lives in `workspaceStore.eo`, NOT in
     * PaintContext, because the data is not iso-keyed · it's a
     * world wrap raster). The Globe / FlatMap render this layer
     * directly when `activeOverlays.has('eo')`. The corner chip stack
     * skips this entry (no `legend` set) because EoLegend.tsx already
     * paints a richer date / attribution strip at the foot of the
     * canvas · adding a second mini legend would duplicate it.
     *
     * Combinability · EO composes with any choropleth · the choropleth
     * paints on top of the GIBS texture at the polygon cap layer.
     * The FlatMap special cases the "EO solo" state (eoOn && !choropleth)
     * to clear borders + make polygons non interactive so the imagery
     * reads cleanly; under composition both layers stay interactive. */
    eo: {
        id: 'eo',
        label: 'Earth Observation',
        accent: '#16563A',
        kind: 'texture',
        slots: ['texture'],
        zOrder: 100,
    },
};

/** Resolve the polygon cap colour for one iso. v2 · single overlay
 *  lookup (no z order walk · only one overlay paints at a time).
 *  Falls through to the baseline faint tint when no overlay is
 *  active or the active overlay returns null for this iso, so the
 *  photoreal texture stays visible on a clean map. */
export function resolvePolygonCap(iso: string, ctx: PaintContext): string {
    if (ctx.activePaint) {
        const fn = OVERLAYS[ctx.activePaint]?.polygonCapColor;
        if (fn) {
            const c = fn(iso, ctx);
            if (c) return c;
        }
    }
    return iso === ctx.hover ? BASELINE_HOVER : BASELINE_REST;
}
