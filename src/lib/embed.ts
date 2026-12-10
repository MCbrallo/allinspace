/**
 * ?embed=1 · the workspace shown inside someone else's page, such as the live
 * preview on mcebral.com.
 *
 * Two things are suppressed there. The guided tour, because a visitor who did
 * not open this page cannot read it and has no way to dismiss it, so it only
 * covers the globe it was meant to explain. And the privacy banner, for the
 * same reason: asking a consent question nobody can answer is worse than not
 * asking. With no consent recorded, analytics never loads either, which is
 * the right answer for a page the visitor did not choose to open.
 *
 * The answer is latched on the first call. The workspace keeps its own state
 * in the URL and rewrites the query string shortly after load, which drops
 * `embed` from it · without the latch the tour reappeared the moment that
 * rewrite landed, because its visibility is recomputed on every render.
 *
 * Client only · `window` does not exist while rendering on the server. That
 * case answers false and is deliberately NOT cached, so the first real call
 * in the browser is the one that decides.
 */
function leer(): boolean {
    try {
        return new URLSearchParams(window.location.search).get('embed') === '1';
    } catch {
        return false;
    }
}

/* Latched as this module is evaluated, which in the browser is while the
 * bundle runs · earlier than any render and far earlier than the effect that
 * rewrites the URL. */
let latched: boolean | null = typeof window === 'undefined' ? null : leer();

export function isEmbedded(): boolean {
    if (latched !== null) return latched;
    if (typeof window === 'undefined') return false;
    latched = leer();
    return latched;
}
