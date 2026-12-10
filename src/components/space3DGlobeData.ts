// Types, category list and the satellite-record builder for the satellite
// catalogue consumers (workspaceData, satSpotlight, TrackerSearchWindow).
import { twoline2satrec, propagate, gstime, eciToGeodetic, radiansToDegrees } from 'satellite.js';
import {
    EARTH_RADIUS_KM, type OrbitType,
    computePeriodMin, computeAltKm, classifyOrbit, revsPerDay,
    orbitShape, extractIntlDes, parseLaunchYear, epochAge,
} from '@/lib/orbitalUtils';

// ══════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════
export interface SatData {
    id: string;
    name: string;
    noradId: number;
    satrec: any;
    lat: number;
    lng: number;
    alt: number;
    altKm: number;
    velocity: number;
    color: string;
    orbitType: OrbitType;
    periodMin: number;
    inclination: number;
    eccentricity: number;
    launchYear: number;
    revs: number;
    epochFreshness: string;
    shape: string;
    intlDes: string;
    tle1: string;
    tle2: string;
}

export interface SearchResult {
    name: string;
    satelliteId: string;
    line1: string;
    line2: string;
}

// ══════════════════════════════════════════════════════════════
// CATEGORIES
// ══════════════════════════════════════════════════════════════
export const CATEGORIES = [
    { id: 'stations', label: 'Space Stations', color: '#F59E0B', group: 'stations', desc: 'ISS, Tiangong & visitors' },
    { id: 'gnss', label: 'Navigation', color: '#8B5CF6', group: 'gnss', desc: 'GPS, Galileo, BeiDou, GLONASS' },
    { id: 'weather', label: 'Weather & Earth', color: '#10B981', group: 'weather', desc: 'Meteorological & climate' },
    { id: 'starlink', label: 'Starlink', color: '#3B82F6', group: 'starlink', desc: 'SpaceX mega-constellation' },
    { id: 'oneweb', label: 'OneWeb', color: '#06B6D4', group: 'oneweb', desc: 'LEO broadband network' },
    { id: 'geo', label: 'Geostationary', color: '#F97316', group: 'geo', desc: 'Comms at 35,786 km' },
    { id: 'debris', label: 'Debris (Cosmos)', color: '#EF4444', group: 'cosmos-1408-debris', desc: 'Cosmos-1408 ASAT test debris' },
    { id: 'active', label: 'All Active', color: '#A855F7', group: 'active', desc: 'Every active payload' },
];

// ══════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════
export function buildSatData(name: string, tle1: string, tle2: string, color: string): SatData | null {
    try {
        const satrec = twoline2satrec(tle1, tle2);
        const noradId = parseInt(tle1.substring(2, 7).trim());
        const period = computePeriodMin(satrec);
        const altKm = computeAltKm(period);
        const ecc = satrec.ecco || 0;
        const inc = satrec.inclo ? (satrec.inclo * 180 / Math.PI) : 0;
        const intlDes = extractIntlDes(tle1);

        // Compute initial position
        const now = new Date();
        let lat = 0, lng = 0, alt = 0.1, velocity = 7.6;
        try {
            const pv = propagate(satrec, now);
            // @ts-ignore
            if (pv.position && typeof pv.position !== 'boolean') {
                // @ts-ignore
                const gd = eciToGeodetic(pv.position, gstime(now));
                lat = radiansToDegrees(gd.latitude);
                lng = radiansToDegrees(gd.longitude);
                alt = gd.height / EARTH_RADIUS_KM;
                // @ts-ignore
                const v = pv.velocity;
                if (v && typeof v !== 'boolean') velocity = Math.sqrt(v.x ** 2 + v.y ** 2 + v.z ** 2);
            }
        } catch {}

        return {
            id: `${noradId}`,
            name: name.trim(),
            noradId,
            satrec,
            lat, lng, alt,
            altKm,
            velocity,
            color,
            orbitType: classifyOrbit(altKm, ecc),
            periodMin: period,
            inclination: inc,
            eccentricity: ecc,
            launchYear: parseLaunchYear(intlDes),
            revs: revsPerDay(satrec),
            epochFreshness: epochAge(satrec),
            shape: orbitShape(ecc),
            intlDes,
            tle1, tle2,
        };
    } catch { return null; }
}
