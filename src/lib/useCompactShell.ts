'use client';

import { useSyncExternalStore } from 'react';

/**
 * Is the workspace running its compact shell?
 *
 * `useIsMobile` answers a narrower question, "is this viewport narrow", and
 * several surfaces outside the workspace use it to stack a two column layout.
 * The workspace needs a different question: is there room for a surface you
 * arrange, or does this have to be a stack you move through.
 *
 * Width alone gets that wrong in one common case. A phone held sideways is
 * about 844 by 390: wide enough to miss a width only breakpoint, and 390px
 * tall, which is not enough height for a floating window model that assumes
 * it can park a 600px panel below a top bar. Landscape fell through to the
 * desktop layout and the windows landed on each other, so the second clause
 * catches short viewports too, bounded by width so a genuinely wide desktop
 * window that happens to be short is left alone.
 *
 * The SAME expression is written in mobile.css. They decide the same layout
 * and must never disagree, so if one changes the other changes with it.
 */
const QUERY = '(max-width: 767px), (max-height: 450px) and (max-width: 1024px)';

function subscribe(cb: () => void): () => void {
    const mql = window.matchMedia(QUERY);
    mql.addEventListener('change', cb);
    /* Resize as a fallback · some embedded webviews fire it and not
     * `change`, and a phone rotating is exactly when this must be right. */
    window.addEventListener('resize', cb);
    window.addEventListener('orientationchange', cb);
    return () => {
        mql.removeEventListener('change', cb);
        window.removeEventListener('resize', cb);
        window.removeEventListener('orientationchange', cb);
    };
}

export function useCompactShell(): boolean {
    return useSyncExternalStore(
        subscribe,
        () => window.matchMedia(QUERY).matches,
        /* No viewport to measure at build time, and the desktop layout is the
         * one that degrades gracefully · same reasoning as useIsMobile. */
        () => false,
    );
}
