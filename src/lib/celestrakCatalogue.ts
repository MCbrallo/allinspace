/**
 * The active-satellite TLE catalogue · fetched once per session.
 *
 * Two independent module caches used to request `/api/celestrak?group=active`
 * separately: satSpotlight.ts wanted the raw TLE lines keyed by NORAD, and
 * workspaceData.ts wanted a parsed catalogue for the globe. Each held its own
 * result and each ran its own fetch, so opening the Tracker downloaded the
 * same 2.4 MB text twice, measured at 4.8 MB in a browser.
 *
 * Both now share this promise. It is deliberately a promise rather than a
 * value, so a second caller arriving while the first request is still in
 * flight joins it instead of starting another.
 *
 * The text is kept, not just the parsed forms, because the two consumers want
 * different structures out of it and parsing is cheap next to the download.
 */
const CACHE: { text: Promise<string> | null } = { text: null };

/** Raw three-line-element text for the active catalogue. Empty on failure,
 *  and a failure is not cached so the next caller retries. */
export function fetchActiveTleText(): Promise<string> {
    if (!CACHE.text) {
        CACHE.text = fetch('/api/celestrak?group=active')
            .then(r => (r.ok ? r.text() : ''))
            .then(t => {
                if (!t) CACHE.text = null;   // let the next caller try again
                return t;
            })
            .catch(() => { CACHE.text = null; return ''; });
    }
    return CACHE.text;
}

/** The catalogue as trimmed, non-empty lines · the shape both parsers start
 *  from. Recomputed per call, which costs nothing next to a 2.4 MB fetch. */
export async function fetchActiveTleLines(): Promise<string[]> {
    const text = await fetchActiveTleText();
    return text.split('\n').map(l => l.trim()).filter(Boolean);
}
