/**
 * launchesFeed · shared, session-cached fetch of the upcoming-launch
 * manifest (Launch Library 2 via /api/launches).
 *
 * Lifted out of CountryDetail so both the dossier's Activity tab and
 * its drill-down overlay (ActivityCardGrid) pull from a single
 * in-memory promise without a circular import between the components.
 */

export interface UpcomingLaunch {
    name: string;
    net: string;
    status: string;
    provider: string;
    pad: string;
    location: string;
    locationCC: string;
    lat: number | null;
    lng: number | null;
    description: string;
    orbit: string;
}

export interface LaunchesFeed {
    results: UpcomingLaunch[];
    fetchedAt?: string;
}

const LAUNCHES_CACHE: { p: Promise<LaunchesFeed | null> | null } = { p: null };

export function fetchLaunches(): Promise<LaunchesFeed | null> {
    if (!LAUNCHES_CACHE.p) {
        LAUNCHES_CACHE.p = fetch('/api/launches')
            .then(r => (r.ok ? r.json() : null))
            .catch(() => null);
    }
    return LAUNCHES_CACHE.p;
}
