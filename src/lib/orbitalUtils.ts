import { propagate, gstime, eciToGeodetic, radiansToDegrees, type SatRec } from 'satellite.js';

export const EARTH_RADIUS_KM = 6371;
const MU = 398600.4418; // km³/s²

export type OrbitType = 'LEO' | 'MEO' | 'GEO' | 'HEO';

/**
 * Orbit class colours · THE table. There is only one.
 *
 * There were five. This one, which is what the globe and the flat map
 * actually paint satellites with; `ORBIT_COLOR_MAP` in DetailPanel, which
 * is what the Tracker drew its legend chips and row dots from; two more
 * copies of the same literal in SatExplorerWindow and IndustryCardGrid;
 * and a fifth set of defaults in DotConstellation.
 *
 * They disagreed, and two of them were INVERTED against each other: MEO
 * was gold in the Tracker and violet in the satellite explorer, GEO the
 * other way round. So the legend a reader learns the colours from sat
 * beside a map painted in a different palette, and drilling from the
 * Tracker into a country's satellites swapped two of the four classes
 * under them.
 *
 * The DetailPanel copy carried a docblock claiming both "keep in sync
 * with ORBIT_COLORS" and "the sanctioned orbit-class hex set". It matched
 * neither.
 *
 * These are the app's palette values, and the majority reading of the
 * three tables that used it. The globe and the flat map change colour
 * here: they were on a generic blue/violet/amber/red that also collided
 * with the status ramp (--status-warn, --status-bad). The legend now
 * matches the map, which is the point of a legend.
 */
export const ORBIT_COLORS: Record<string, string> = {
    LEO: '#33C0D6',
    MEO: '#7C5CE6',
    GEO: '#E6B450',
    HEO: '#C2502E',
    UNK: '#5B6376',
};

/** The colour for an orbit class, falling back to the unknown grey
 *  rather than to whatever hex each call site used to pick for itself
 *  (there were four different fallbacks). */
export function orbitColor(orbit?: string | null): string {
    return (orbit && ORBIT_COLORS[orbit]) || ORBIT_COLORS.UNK;
}

export function computePeriodMin(satrec: SatRec): number {
    const n = satrec?.no; // radians/min
    if (!n || n <= 0) return 0;
    return (2 * Math.PI) / n;
}

export function computeAltKm(periodMin: number): number {
    if (periodMin <= 0) return 0;
    const T = periodMin * 60;
    const a = Math.cbrt((MU * T * T) / (4 * Math.PI * Math.PI));
    return Math.max(0, a - EARTH_RADIUS_KM);
}

/**
 * Smooth, monotonic altitude compression for rendering on the globe.
 * Input and output are in Earth radii. Low orbits stay true to scale;
 * higher orbits are compressed with a log curve so a GEO ring or a HEO
 * ellipse stays a smooth, viewable closed loop. Unlike a hard clamp it
 * never flattens part of the orbit, so the trajectory shape is preserved.
 */
export function compressAlt(a: number): number {
    if (!isFinite(a) || a <= 0) return 0;
    return a <= 1 ? a : 1 + Math.log1p(a - 1);
}

export function classifyOrbit(altKm: number, ecc: number): OrbitType {
    if (ecc > 0.25) return 'HEO';
    if (altKm > 34000) return 'GEO';
    if (altKm > 2000) return 'MEO';
    return 'LEO';
}

export function revsPerDay(satrec: SatRec): number {
    return ((satrec?.no || 0) * 1440) / (2 * Math.PI);
}

export function orbitShape(ecc: number): string {
    if (ecc < 0.005) return 'Circular';
    if (ecc < 0.05) return 'Near-Circular';
    if (ecc < 0.25) return 'Elliptical';
    return 'Highly Elliptical';
}

export function extractIntlDes(tle1: string): string {
    if (!tle1 || tle1.length < 18) return '';
    return tle1.substring(9, 17).trim();
}

export function parseLaunchYear(intlDes: string): number {
    if (!intlDes) return 0;
    const m = intlDes.match(/^(\d{2})/);
    if (!m) return 0;
    const y = parseInt(m[1]);
    return y > 56 ? 1900 + y : 2000 + y;
}

export function epochAge(satrec: SatRec): string {
    if (!satrec?.epochyr && satrec?.epochyr !== 0) return '—';
    const yr = satrec.epochyr < 57 ? 2000 + satrec.epochyr : 1900 + satrec.epochyr;
    const ep = new Date(yr, 0, 1);
    ep.setDate(ep.getDate() + (satrec.epochdays || 1) - 1);
    const h = Math.floor((Date.now() - ep.getTime()) / 3600000);
    if (h < 0) return 'Future';
    if (h < 1) return 'Just now';
    if (h < 24) return `${h}h ago`;
    const d = Math.floor(h / 24);
    if (d < 30) return `${d}d ago`;
    return `${Math.floor(d / 30)}mo ago`;
}

export interface PathSegment {
    color: string;
    path: number[][];
}

export function generatePath(
    satrec: SatRec,
    color: string,
    numPts = 120,
    stepMs = 60000,
    ground = false
): PathSegment[] {
    const segs: PathSegment[] = [];
    let cur: number[][] = [];
    const base = Date.now();
    let prevLng: number | null = null;

    // For 3D orbit paths, freeze GMST at the observation start time.
    // This renders the orbit in an inertial reference frame — producing a
    // proper closed ellipse — rather than in Earth-fixed coordinates where
    // the orbit drifts with Earth's rotation and never closes.
    const baseDate = new Date(base);
    const fixedGmst = gstime(baseDate);

    for (let i = 0; i < numPts; i++) {
        const t = new Date(base + i * stepMs);
        try {
            const pv = propagate(satrec, t);
            if (!pv || !pv.position || typeof pv.position === 'boolean') continue;
            // Use fixed GMST for both 3D orbit and ground track so they align visually.
            // The ground track is the direct sub-orbital projection of the 3D path.
            const gd = eciToGeodetic(pv.position, fixedGmst);
            const lat = radiansToDegrees(gd.latitude);
            const lng = radiansToDegrees(gd.longitude);
            const alt = ground ? 0.003 : gd.height / EARTH_RADIUS_KM;
            if (isNaN(lat) || isNaN(lng) || isNaN(alt)) continue;
            if (!ground && (alt < -0.1 || alt > 100)) continue;

            // Only split at longitude wraparound for GROUND TRACKS (2D projection).
            if (ground && prevLng !== null && Math.abs(lng - prevLng) > 180) {
                if (cur.length > 0) segs.push({ color, path: cur });
                cur = [];
            }
            cur.push([lat, lng, alt]);
            prevLng = lng;
        } catch {}
    }
    if (cur.length > 0) segs.push({ color, path: cur });
    return segs;
}
