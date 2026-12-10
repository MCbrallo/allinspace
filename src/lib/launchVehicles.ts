/**
 * Launch vehicle entity API.
 *
 *   vehicleFor(id)              · slug lookup
 *   findVehicleByName(needle)   · pivot resolver · matches the
 *                                 SatelliteRecord.launchVehicle
 *                                 string (e.g. "Falcon 9", "Long
 *                                 March 5") to a Wikidata entity
 *
 * GCAT launch-name conventions don't always match Wikidata labels
 * exactly ("Falcon 9" vs "Falcon 9 Block 5"), so the resolver also
 * tries a "starts-with" match against the Wikidata label after the
 * strict exact match fails · this is the one deliberate exception
 * to the strict-match-only policy because vehicle naming is
 * inherently variant-suffixed and coverage matters more here.
 */

import vehiclesData from './database/launchVehicles.wikidata.json';
import type { LaunchVehicleRecord } from './launchVehicleTypes';

const WD: Record<string, LaunchVehicleRecord> = vehiclesData as unknown as Record<string, LaunchVehicleRecord>;

export function vehicleFor(id: string): LaunchVehicleRecord | null {
    return WD[id] ?? null;
}

let NAME_INDEX: Map<string, string> | null = null;
let PREFIX_LIST: { prefix: string; id: string }[] | null = null;

function normalise(s: string): string {
    return s.toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[.,'"’]+/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function buildIndex() {
    const exact = new Map<string, string>();
    const prefixes: { prefix: string; id: string }[] = [];
    for (const [id, rec] of Object.entries(WD)) {
        const add = (raw: string | undefined) => {
            if (!raw) return;
            const n = normalise(raw);
            if (n && !exact.has(n)) exact.set(n, id);
            // Also remember the shortest sensible prefix (first 2 words)
            // for the variant-suffix fallback ("Falcon 9 Block 5" →
            // matches the "falcon 9" record).
            const tokens = n.split(' ');
            if (tokens.length >= 2) {
                prefixes.push({ prefix: tokens.slice(0, 2).join(' '), id });
            }
        };
        add(rec.name);
        rec.altNames?.forEach(add);
    }
    // Sort prefixes longest-first so a more specific match wins ·
    // "Long March 5" beats "Long March".
    prefixes.sort((a, b) => b.prefix.length - a.prefix.length);
    NAME_INDEX = exact;
    PREFIX_LIST = prefixes;
}

export function findVehicleByName(needle: string): LaunchVehicleRecord | null {
    if (!needle) return null;
    if (!NAME_INDEX || !PREFIX_LIST) buildIndex();
    const n = normalise(needle);
    if (!n) return null;
    // Try exact match first
    const exact = NAME_INDEX!.get(n);
    if (exact) return WD[exact];
    // Then prefix match · the needle starts with a known vehicle name.
    // E.g. "Falcon 9 Block 5" starts with "falcon 9" → matches.
    for (const { prefix, id } of PREFIX_LIST!) {
        if (n.startsWith(prefix + ' ') || n === prefix) return WD[id];
    }
    return null;
}
