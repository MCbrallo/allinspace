/**
 * Spaceport entity API.
 *
 *   spaceportFor(id)                 · slug lookup
 *   spaceportByCode(satcatCode)      · SATCAT launch-site code lookup
 *                                      via the altNames index (lets a
 *                                      SatelliteRecord pivot directly
 *                                      on "AFETR" → cape-canaveral)
 *   findSpaceportByName(needle)      · free-form name lookup
 *
 * Single tier · Wikidata only (CC0). Run npm run ingest:spaceports
 * to refresh.
 */

import spaceportsData from './database/spaceports.wikidata.json';
import type { SpaceportRecord } from './spaceportTypes';

const WD: Record<string, SpaceportRecord> = spaceportsData as unknown as Record<string, SpaceportRecord>;

export function spaceportFor(id: string): SpaceportRecord | null {
    return WD[id] ?? null;
}

/* ── Country index · lazy-built ────────────────────────────────
 * Reconciled spaceport→ISO-3 join. Country codes are the
 * modern ISO-3 the facility physically sits in; historical Wikidata
 * codes (e.g. SUN) are normalised by scripts/reconcile_spaceports.mjs
 * before this map is read, so every key here resolves in the registry
 * (CUW = Curaçao is a valid ISO-3 outside the 208-country dossier spine). */
let COUNTRY_GROUPS: Map<string, SpaceportRecord[]> | null = null;

function buildCountryIndex() {
    const m = new Map<string, SpaceportRecord[]>();
    for (const rec of Object.values(WD)) {
        if (!rec.country) continue;
        const iso = rec.country.toUpperCase();
        const arr = m.get(iso) ?? [];
        arr.push(rec);
        m.set(iso, arr);
    }
    COUNTRY_GROUPS = m;
}

/** All Wikidata spaceports physically located in a country (by ISO-3). */
export function spaceportsForCountry(iso3: string): SpaceportRecord[] {
    if (!iso3) return [];
    if (!COUNTRY_GROUPS) buildCountryIndex();
    return COUNTRY_GROUPS!.get(iso3.toUpperCase()) ?? [];
}

/** ISO-3 codes that host at least one Wikidata spaceport. */
export function spaceportCountries(): string[] {
    if (!COUNTRY_GROUPS) buildCountryIndex();
    return [...COUNTRY_GROUPS!.keys()].sort();
}

/* ── Code / name index · lazy-built ────────────────────────────
 * The SatelliteRecord exposes launchSiteCode (SATCAT 4-5 char code
 * like AFETR, KOU, JSC) and launchSite (human label). The Wikidata
 * altNames array carries these codes for the major launch sites,
 * so we can pivot by code · faster than fuzzy-matching the human
 * label. Both maps are built once and shared across calls. */

let CODE_INDEX: Map<string, string> | null = null;
let NAME_INDEX: Map<string, string> | null = null;

function normalise(s: string): string {
    return s
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[.,'"’]+/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function buildIndexes() {
    const code = new Map<string, string>();
    const name = new Map<string, string>();
    for (const [id, rec] of Object.entries(WD)) {
        const add = (raw: string | undefined) => {
            if (!raw) return;
            const n = normalise(raw);
            if (n && !name.has(n)) name.set(n, id);
            // Treat short uppercase tokens (≤ 6 chars) as SATCAT-style
            // codes · indexed in both maps so a lookup by either
            // facet finds the same record.
            const upper = raw.trim().toUpperCase();
            if (/^[A-Z0-9]{2,6}$/.test(upper) && !code.has(upper)) code.set(upper, id);
        };
        add(rec.name);
        rec.altNames?.forEach(add);
    }
    CODE_INDEX = code;
    NAME_INDEX = name;
}

export function spaceportByCode(satcatCode: string): SpaceportRecord | null {
    if (!CODE_INDEX || !NAME_INDEX) buildIndexes();
    const id = CODE_INDEX!.get(satcatCode.trim().toUpperCase());
    return id ? WD[id] : null;
}

export function findSpaceportByName(needle: string): SpaceportRecord | null {
    if (!CODE_INDEX || !NAME_INDEX) buildIndexes();
    if (!needle) return null;
    const id = NAME_INDEX!.get(normalise(needle));
    return id ? WD[id] : null;
}
