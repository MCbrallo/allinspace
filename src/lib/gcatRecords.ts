/**
 * Single import point for the GCAT payload catalogue
 * (`satellites.gcat.json`, ~5.8 MB · ~26k records).
 *
 * Both `satellites.ts` (entity merge) and `satellitesByCountry.ts`
 * (per-country operational counts) consume this map. Before this, each
 * imported the JSON directly, which shipped the payload to the client
 * twice; this module guarantees exactly one import in the bundle graph.
 */

import gcatData from './database/satellites.gcat.json';
import type { SatelliteStatus } from './satelliteTypes';

/** Shape of the records inside satellites.gcat.json. Kept narrow on
 *  purpose · we only expose the GCAT fields the runtime actually
 *  consumes, even though the script writes a wider object. */
export interface GcatRecord {
    norad: string;
    cospar?: string;
    name?: string;
    operator?: string;
    ownerState?: string;
    manufacturer?: string;
    bus?: string;
    launchDate?: string;
    endOfLifeDate?: string;
    status?: SatelliteStatus;
    massKg?: number;
    altNames?: string;
}

export const GCAT: Record<string, GcatRecord> = gcatData as unknown as Record<string, GcatRecord>;
