/**
 * Which entries in a country's launch_centres array are actually launch
 * sites, and which are only recorded there.
 *
 * The array has always held three kinds of thing at once. Real launch
 * sites; facilities that have never hosted a launch and are recorded for
 * completeness, such as the Zhanyi tracking station under the Xi'an
 * Satellite Control Center, inland in Yunnan; and sites a country uses
 * but does not hold, such as Baikonur, which is in Kazakhstan and leased.
 *
 * Every count in the interface read `centres.length`, so all three
 * counted. the exclusions were carried in the site's own
 * name instead: Russia's entry literally read "Baikonur Cosmodrome (note
 * only, not counted)" on the page, while every count still included it.
 *
 * `counts_as_launch_site: false` marks an entry as recorded but not
 * counted. Absent means counted, so nothing has to be back-filled and a
 * new entry is counted by default.
 */

export interface LaunchSiteLike {
    name?: string;
    counts_as_launch_site?: boolean;
}

/** True when this entry should be counted as one of the country's launch sites. */
export function countsAsLaunchSite(c: LaunchSiteLike | null | undefined): boolean {
    return !!c && c.counts_as_launch_site !== false;
}

/** The subset of a launch_centres array that counts. */
export function countedLaunchSites<T extends LaunchSiteLike>(centres: readonly T[] | null | undefined): T[] {
    return (centres ?? []).filter(countsAsLaunchSite);
}

/** How many launch sites a country holds. */
export function launchSiteCount(centres: readonly LaunchSiteLike[] | null | undefined): number {
    return countedLaunchSites(centres).length;
}
