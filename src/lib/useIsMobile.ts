'use client';

import { useSyncExternalStore } from 'react';

const MOBILE_BREAKPOINT = 768;
const QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`;

/**
 * Viewport width as a boolean.
 *
 * matchMedia is an external store, so it is read with the hook built for
 * external stores. The previous version seeded state to `false` and corrected
 * it in an effect, which meant every mobile visitor rendered one frame of the
 * desktop layout before it flipped. useSyncExternalStore reads the real value
 * during the first client render instead, so there is no flip.
 *
 * The server snapshot stays `false` because there is no viewport to measure at
 * build time and the desktop layout is the one that degrades gracefully.
 */
function subscribe(cb: () => void): () => void {
    const mql = window.matchMedia(QUERY);
    mql.addEventListener('change', cb);
    /* Resize as a fallback · some embedded webviews fire it and not `change`. */
    window.addEventListener('resize', cb);
    return () => {
        mql.removeEventListener('change', cb);
        window.removeEventListener('resize', cb);
    };
}

export function useIsMobile(): boolean {
    return useSyncExternalStore(
        subscribe,
        () => window.matchMedia(QUERY).matches,
        () => false,
    );
}
