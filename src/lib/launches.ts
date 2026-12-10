/**
 * Launch entity API.
 *
 *   launchFor(id)                · merged record (featured ∪ gcat)
 *   launchesByVehicle(vehicleId) · list of launches that flew on a
 *                                  given launch vehicle · used by
 *                                  LaunchVehicleDetail's notable
 *                                  launches pivot
 *   launchesBySpaceport(siteCode | id)
 *                                · list of launches that left from a
 *                                  given pad · used by SpaceportDetail
 *   launchesBySatellite(noradId) · the launch that deployed a NORAD
 *                                  payload · single record, used by
 *                                  SatelliteDetail's "Launched on" row
 *   findLaunchByName(needle)     · fuzzy name resolver
 *   tiersFor(id)                 · which tier carries the record
 *
 * Two data tiers:
 *
 *   1 · FEATURED   ~150 hand-curated launches with editorial prose
 *                  and per-record citations. Lives in
 *                  src/lib/database/featuredLaunches.ts.
 *   2 · CATALOGUE  7 300+ orbital and deep-space launches from GCAT
 *                  (Jonathan McDowell · CC BY 4.0). Slim schema,
 *                  ingested via npm run ingest:gcat-launches into
 *                  src/lib/database/launches.gcat.json.
 *
 * Merge rule · featured wins field-by-field over catalogue, except
 * the launchTag remains the join key so a re-ingest does not orphan
 * featured records.
 */

import { FEATURED_LAUNCHES } from './database/featuredLaunches';
import gcatData from './database/launches.gcat.json';
import type { LaunchRecord } from './launchTypes';

/** Catalogue keyed by GCAT launch_tag. The featured records also
 *  carry a launchTag so they can be merged with the catalogue rows
 *  on lookup · the slug id is the public-facing primary key. */
const GCAT: Record<string, LaunchRecord> =
    gcatData as unknown as Record<string, LaunchRecord>;

/* ── Slug → record indices ─────────────────────────────────────
 * Both tiers are keyed differently in storage (featured by slug,
 * gcat by launchTag) but we expose a single id-based API. Build a
 * slug index on first access for the catalogue layer and reuse it
 * for every subsequent call. */

let SLUG_TO_TAG: Map<string, string> | null = null;
function ensureSlugIndex() {
    if (SLUG_TO_TAG) return;
    const m = new Map<string, string>();
    for (const [tag, rec] of Object.entries(GCAT)) {
        if (rec.id) m.set(rec.id, tag);
    }
    SLUG_TO_TAG = m;
}

/** Merge a featured record over a catalogue record. Both must
 *  share the same slug. */
function mergeRecords(featured: LaunchRecord | null, gcat: LaunchRecord | null): LaunchRecord | null {
    if (!featured && !gcat) return null;
    if (!featured) return gcat;
    if (!gcat) return featured;
    const merged: LaunchRecord = { ...gcat };
    for (const k of Object.keys(featured) as (keyof LaunchRecord)[]) {
        const v = featured[k];
        if (v === undefined || v === null) continue;
        if (Array.isArray(v) && v.length === 0) continue;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (merged as any)[k] = v;
    }
    // If the catalogue carries a payload list and the featured record
    // doesn't curate one, keep the catalogue payloads · this is the
    // common case for featured launches where we don't list NORADs.
    if (!featured.payloadNorads && gcat.payloadNorads) {
        merged.payloadNorads = gcat.payloadNorads;
    }
    return merged;
}

/** Slug lookup. Returns the merged featured ∪ catalogue record. */
export function launchFor(id: string): LaunchRecord | null {
    ensureSlugIndex();
    const featured = FEATURED_LAUNCHES[id] || null;
    let gcat: LaunchRecord | null = null;
    // Featured records carry a launchTag so we can look up the
    // catalogue row directly.
    if (featured?.launchTag) {
        gcat = GCAT[featured.launchTag] || null;
    } else {
        const tag = SLUG_TO_TAG!.get(id);
        if (tag) gcat = GCAT[tag] || null;
    }
    return mergeRecords(featured, gcat);
}

/** Whether either tier carries the record. */
export function tiersFor(id: string): { featured: boolean; gcat: boolean } {
    ensureSlugIndex();
    const featured = id in FEATURED_LAUNCHES;
    let gcat = false;
    const fr = FEATURED_LAUNCHES[id];
    if (fr?.launchTag && GCAT[fr.launchTag]) gcat = true;
    else if (SLUG_TO_TAG!.has(id)) gcat = true;
    return { featured, gcat };
}

/* ── Pivot helpers ─────────────────────────────────────────────
 * Each helper iterates a small subset of the catalogue · with 7k
 * records the linear scan completes in a few milliseconds. We cache
 * the secondary indices lazily on first call so a hot path (e.g.
 * the SpaceportDetail "notable launches" list) avoids rebuilding. */

let BY_VEHICLE: Map<string, string[]> | null = null;
let BY_SITE: Map<string, string[]> | null = null;
let BY_NORAD: Map<string, string> | null = null;

function ensureSecondaryIndices() {
    if (BY_VEHICLE && BY_SITE && BY_NORAD) return;
    const byV = new Map<string, string[]>();
    const byS = new Map<string, string[]>();
    const byN = new Map<string, string>();

    const addV = (vid: string | undefined, slug: string) => {
        if (!vid) return;
        const arr = byV.get(vid) ?? [];
        arr.push(slug);
        byV.set(vid, arr);
    };
    const addS = (key: string | undefined, slug: string) => {
        if (!key) return;
        const arr = byS.get(key) ?? [];
        arr.push(slug);
        byS.set(key, arr);
    };

    // Walk the catalogue first; featured records merge on top.
    for (const [tag, rec] of Object.entries(GCAT)) {
        const slug = rec.id || tag;
        addV(rec.vehicleId, slug);
        // Index by slug (spaceport id) AND by raw GCAT code so callers
        // pivot by whichever key they have on hand.
        addS(rec.siteId, slug);
        addS(rec.siteCode ? rec.siteCode.toUpperCase() : undefined, slug);
        if (rec.payloadNorads) {
            for (const n of rec.payloadNorads) {
                if (!byN.has(n)) byN.set(n, slug);
            }
        }
    }
    // Featured records that don't share a tag with the catalogue still
    // need to appear in the pivot lists · iterate them too.
    for (const [slug, rec] of Object.entries(FEATURED_LAUNCHES)) {
        const inGcat = rec.launchTag && GCAT[rec.launchTag];
        if (inGcat) continue;
        addV(rec.vehicleId, slug);
        addS(rec.siteId, slug);
        addS(rec.siteCode ? rec.siteCode.toUpperCase() : undefined, slug);
        if (rec.payloadNorads) {
            for (const n of rec.payloadNorads) {
                if (!byN.has(n)) byN.set(n, slug);
            }
        }
    }

    // Sort each bucket descending by date · the most recent launches
    // surface first on each pivot panel. Featured launches keep their
    // editorial prose so we want them prominent regardless of age.
    const dateOf = (slug: string): string => {
        const rec = launchFor(slug);
        return rec?.date || '0000';
    };
    for (const arr of byV.values()) arr.sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
    for (const arr of byS.values()) arr.sort((a, b) => dateOf(b).localeCompare(dateOf(a)));

    BY_VEHICLE = byV;
    BY_SITE = byS;
    BY_NORAD = byN;
}

/** Launches that flew on the given launch vehicle (by vehicle slug,
 *  e.g. 'falcon-9'). Returns up to `limit` slugs ordered most-recent
 *  first. Used by LaunchVehicleDetail to populate the "notable
 *  launches" chip cloud. */
export function launchesByVehicle(vehicleId: string, limit = 50): string[] {
    if (!vehicleId) return [];
    ensureSecondaryIndices();
    const arr = BY_VEHICLE!.get(vehicleId) ?? [];
    return arr.slice(0, limit);
}

/** Launches from a given spaceport. Accepts either the spaceport
 *  slug (`kennedy-space-center`) or the GCAT site code (`KSC`). */
export function launchesBySpaceport(siteKey: string, limit = 50): string[] {
    if (!siteKey) return [];
    ensureSecondaryIndices();
    const k1 = BY_SITE!.get(siteKey);
    if (k1) return k1.slice(0, limit);
    const k2 = BY_SITE!.get(siteKey.toUpperCase());
    return k2 ? k2.slice(0, limit) : [];
}

/** The launch that deployed a given NORAD payload, or null. */
export function launchesBySatellite(noradId: string | number): LaunchRecord | null {
    if (noradId == null) return null;
    ensureSecondaryIndices();
    const slug = BY_NORAD!.get(String(noradId));
    return slug ? launchFor(slug) : null;
}

/* ── Free-text name resolver ──────────────────────────────────
 * Used by callers that have a mission string but no slug yet ·
 * mostly the integration sites where the catalogue tag is unknown.
 * Matches against name and altNames after a normalise() pass. */

let NAME_INDEX: Map<string, string> | null = null;
function normalise(s: string): string {
    return s
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[.,'"’]+/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}
function buildNameIndex() {
    const idx = new Map<string, string>();
    const add = (raw: string | undefined, slug: string) => {
        if (!raw) return;
        const n = normalise(raw);
        if (n && !idx.has(n)) idx.set(n, slug);
    };
    // Featured first · its altNames carry the popular designations and
    // win the slot when both layers would map the same key.
    for (const [slug, rec] of Object.entries(FEATURED_LAUNCHES)) {
        add(rec.mission, slug);
        rec.altNames?.forEach(n => add(n, slug));
    }
    for (const [tag, rec] of Object.entries(GCAT)) {
        const slug = rec.id || tag;
        add(rec.mission, slug);
    }
    NAME_INDEX = idx;
}
export function findLaunchByName(needle: string): LaunchRecord | null {
    if (!needle) return null;
    if (!NAME_INDEX) buildNameIndex();
    const n = normalise(needle);
    const slug = NAME_INDEX!.get(n);
    return slug ? launchFor(slug) : null;
}
