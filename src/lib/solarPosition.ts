/**
 * Sub-solar point computation · returns the latitude and longitude
 * directly under the Sun at a given UTC moment. Used by the workspace
 * globe to render a live day / night terminator.
 *
 * Algorithm: the standard "low-precision sun position" formula in the
 * Astronomical Almanac (good to ~0.01° over the current era · plenty
 * accurate for a visual shadow). Steps:
 *   1. Days since J2000.0 (2000-01-01 12:00 UT)
 *   2. Mean longitude and mean anomaly of the Sun
 *   3. Ecliptic longitude after the equation-of-centre correction
 *   4. Obliquity of the ecliptic
 *   5. Declination + right ascension
 *   6. Greenwich Mean Sidereal Time → sub-solar longitude = GMST − RA
 *
 * Sources:
 *  · Meeus, Astronomical Algorithms (2nd ed.), chapter 25 ("Solar Coordinates").
 *  · USNO Astronomical Applications Department, "Approximate Solar
 *    Coordinates" (2024 reprint of the Almanac low-precision formulas).
 */

/** Return value · degrees. */
export interface SubSolarPoint {
    /** Sub-solar latitude · positive north of the equator. */
    lat: number;
    /** Sub-solar longitude · positive east of Greenwich. Range [-180, 180]. */
    lng: number;
}

const DEG = Math.PI / 180;
const J2000_UT = Date.UTC(2000, 0, 1, 12, 0, 0); // 2000-01-01 12:00 UT in ms

/** Compute the sub-solar point on Earth at the given moment (defaults to now). */
export function subSolarPoint(at: Date = new Date()): SubSolarPoint {
    // Days since J2000.0 (fractional).
    const d = (at.getTime() - J2000_UT) / 86400000;

    // Mean longitude (deg, in [0, 360))
    const meanLon = mod360(280.46 + 0.9856474 * d);
    // Mean anomaly (deg, [0, 360))
    const meanAnomaly = mod360(357.528 + 0.9856003 * d);
    // Ecliptic longitude with the equation-of-centre correction.
    const eclipticLon = meanLon
        + 1.915 * Math.sin(meanAnomaly * DEG)
        + 0.020 * Math.sin(2 * meanAnomaly * DEG);
    // Obliquity of the ecliptic.
    const obliquity = 23.439 - 0.0000004 * d;

    const sinL = Math.sin(eclipticLon * DEG);
    const cosL = Math.cos(eclipticLon * DEG);
    const sinO = Math.sin(obliquity * DEG);
    const cosO = Math.cos(obliquity * DEG);

    // Declination of the Sun (= sub-solar latitude).
    const decl = Math.asin(sinO * sinL) / DEG;
    // Right ascension, in [0, 360).
    const ra = mod360(Math.atan2(cosO * sinL, cosL) / DEG);

    // Greenwich Mean Sidereal Time (deg). The classical IAU 1982 series
    // is overkill here · the linear part is accurate to <0.01° over many
    // decades for our visual use.
    const gmst = mod360(280.46061837 + 360.98564736629 * d);

    // Sub-solar longitude = GMST − right ascension, wrapped to [-180, 180].
    const lng = mod180(gmst - ra);
    return { lat: decl, lng };
}

/** Normalise an angle to [0, 360). */
function mod360(x: number): number {
    const m = x % 360;
    return m < 0 ? m + 360 : m;
}
/** Normalise an angle to [-180, 180]. */
function mod180(x: number): number {
    const m = mod360(x + 180) - 180;
    return m;
}
