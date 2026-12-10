/**
 * Freshness grammar · the single shared module of staleness thresholds
 * per feed (silence means fresh). Consumed by the
 * API guards (/api/launches, /api/celestrak, /api/satcat), the UI
 * captions (Briefing window subtitles, SatelliteDetail meta line) and
 * the future /status page. UI surfaces stay silent while data is under
 * threshold and declare their age with a middle dot caption only when
 * a feed crosses it. Never hand roll date math for these labels.
 */

/** Staleness thresholds per feed, in milliseconds. */
export const FRESHNESS = {
    launches: 6 * 3600e3,
    news: 2 * 3600e3,
    weather: 30 * 60e3,
    tle: 7 * 86400e3,
} as const;

export type FreshnessKind = keyof typeof FRESHNESS;

/** Accepts an ISO string or epoch ms; null when missing or unparsable. */
function toMs(fetchedAt: string | number | null | undefined): number | null {
    if (fetchedAt == null) return null;
    const t = typeof fetchedAt === 'number' ? fetchedAt : new Date(fetchedAt).getTime();
    return Number.isFinite(t) ? t : null;
}

/** Age of a payload in ms · null when fetchedAt is missing or invalid. */
export function ageMs(fetchedAt: string | number | null | undefined): number | null {
    const t = toMs(fetchedAt);
    if (t === null) return null;
    return Math.max(0, Date.now() - t);
}

/**
 * Human age caption · 'Updated 4 min ago', 'Updated 3 h ago',
 * 'Updated 2 d ago'. Returns null when fetchedAt is unknown so the
 * caller can fall back to an honest 'age unknown' copy of its own.
 */
export function ageLabel(fetchedAt: string | number | null | undefined): string | null {
    const age = ageMs(fetchedAt);
    if (age === null) return null;
    const min = Math.floor(age / 60e3);
    if (min < 1) return 'Updated just now';
    if (min < 60) return `Updated ${min} min ago`;
    const h = Math.floor(min / 60);
    if (h < 48) return `Updated ${h} h ago`;
    return `Updated ${Math.floor(h / 24)} d ago`;
}

/**
 * True when the payload age crosses the feed's threshold. An unknown
 * fetchedAt counts as stale: a feed that cannot declare its age has no
 * claim to silence.
 */
export function isStale(kind: FreshnessKind, fetchedAt: string | number | null | undefined): boolean {
    const age = ageMs(fetchedAt);
    if (age === null) return true;
    return age > FRESHNESS[kind];
}
