/**
 * Small geographic primitives shared across server actions and clients.
 * Pulled out of the (now-deleted) OrbitalInsights/insightConstants module
 * so a 380-line dead file no longer needs to live just for one type.
 */

export interface AreaBounds {
    south: number;
    west:  number;
    north: number;
    east:  number;
}
