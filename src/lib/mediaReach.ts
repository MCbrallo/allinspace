/**
 * What a media outlet's audience reach cell should say when it has no number.
 *
 * Until now the interface rendered a reach percentage when one existed and
 * rendered nothing at all when one did not. That collapsed four different
 * facts into the same silence:
 *
 *   · nobody measures this outlet, established by research
 *   · a figure existed, two sources disagree, so neither is published
 *   · the outlet named here may not be the one the figure belongs to
 *   · nobody has looked yet
 *
 * The first three were already researched and written into the data, each with
 * its own source object. None of them
 * reached a reader, because the only render path was gated on the number
 * being present. 266 explanations sat in the dump and were rendered by
 * nothing. The fourth was not recorded anywhere at all.
 *
 * This module is the single place that decides what such a cell says, so
 * the eight render sites that show reach cannot drift apart again. It is
 * also what the twenty first data-contract invariant checks against.
 */

/** The shape the dossier stores for a broadcaster or a newspaper. */
export interface ReachBearing {
    name?: string;
    reach_pct?: number | null;
    circulation?: number | null;
    /** Present when the figure was researched, whether or not one survived. */
    reach_source?: {
        title?: string;
        publisher?: string;
        url?: string;
        supports?: string;
        note?: string;
    } | null;
    /** Present when no research has been done on this cell. Prose, like
     *  literacy_blank_reason and gdp_per_capita_blank_reason. */
    reach_blank_reason?: string | null;
}

/** Why a reach cell is empty. 'none' means it is not empty. */
export type ReachBlankKind =
    | 'none'
    | 'no-measurement'
    | 'sources-disagree'
    | 'outlet-in-question'
    | 'not-researched';

export interface ReachDisplay {
    kind: ReachBlankKind;
    /** What goes in place of the number. Empty when there is a number. */
    label: string;
    /** The full statement, for a tooltip or an expanded row. */
    detail: string;
    /** The source behind the statement, when the research produced one. */
    url?: string;
    /** Set when a real figure is present, already formatted. */
    figure?: string;
}

/* The four researched outcomes are told apart by the title the research
 * pass wrote. Matching on the title rather than on free text keeps this
 * from firing on a note that merely mentions a phrase. */
const BLANK_LABEL: Record<Exclude<ReachBlankKind, 'none'>, string> = {
    'no-measurement': 'No measurement published',
    'sources-disagree': 'Figure withdrawn, sources disagree',
    'outlet-in-question': 'Figure withdrawn, outlet in question',
    'not-researched': 'Not yet researched',
};

/** Classify a reach cell without formatting it. Used by the invariant too. */
export function reachBlankKind(o: ReachBearing | null | undefined): ReachBlankKind {
    if (!o) return 'not-researched';
    if (o.reach_pct != null) return 'none';

    const title = String(o.reach_source?.title ?? '').toLowerCase();
    if (title.startsWith('no published audience measurement')) return 'no-measurement';
    if (title.startsWith('no official audience measurement')) return 'no-measurement';
    if (title.startsWith('no defensible figure')) return 'sources-disagree';
    if (title.startsWith('outlet identity in question')) return 'outlet-in-question';

    /* A research pass that produced some other source object still counts
     * as researched: it says something, and what it says is the detail. */
    if (o.reach_source?.supports || o.reach_source?.title) return 'no-measurement';

    return 'not-researched';
}

/**
 * Turn a reach cell into what the page should show. Callers render
 * `figure` when it is set and `label` otherwise, and hang `detail` off
 * whichever they render.
 */
export function reachDisplay(
    o: ReachBearing | null | undefined,
    opts: { suffix?: string } = {},
): ReachDisplay {
    const kind = reachBlankKind(o);

    /* reachBlankKind only answers 'none' when a figure is present, which
     * means `o` exists. The explicit test is here so the compiler knows it
     * too, rather than being told to trust us with a non-null assertion. */
    if (kind === 'none' && o && o.reach_pct != null) {
        return {
            kind,
            label: '',
            detail: String(o.reach_source?.supports ?? ''),
            url: o.reach_source?.url ?? undefined,
            figure: `${o.reach_pct}${opts.suffix ?? '%'}`,
        };
    }

    /* Circulation is a different measurement, not a substitute for reach,
     * so it is offered beside the statement rather than in place of it. */
    const circ = o?.circulation != null
        ? ` Circulation of ${o.circulation.toLocaleString('en-US')} is on record, which counts copies rather than audience.`
        : '';

    /* Past the figure branch there is no number, so 'none' cannot apply.
     * Anything still carrying it is a cell nobody has researched. */
    const blank: Exclude<ReachBlankKind, 'none'> = kind === 'none' ? 'not-researched' : kind;

    if (blank === 'not-researched') {
        return {
            kind: blank,
            label: BLANK_LABEL[blank],
            detail: (o?.reach_blank_reason?.trim()
                || 'No audience reach figure has been researched for this outlet yet. '
                + 'This says nothing about whether one exists: the research pass that '
                + 'checked other countries has not reached this one.') + circ,
        };
    }

    const src = o?.reach_source;
    return {
        kind: blank,
        label: BLANK_LABEL[blank],
        detail: (String(src?.supports ?? src?.title ?? '').trim()
            || 'A reach figure was researched for this outlet and none could be published.') + circ,
        url: src?.url ?? undefined,
    };
}

/**
 * The short line a compact card shows under an outlet name: either the
 * figure with its wording, or the reason there is none.
 */
export function reachCaption(o: ReachBearing | null | undefined, withUnit: string): string {
    const d = reachDisplay(o);
    return d.figure ? `${d.figure} ${withUnit}` : d.label;
}
