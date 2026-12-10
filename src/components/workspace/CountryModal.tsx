'use client';

import { useCallback, useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useWorkspace } from './workspaceStore';
import { useFocusTrap } from '@/lib/useFocusTrap';

/**
 * Country dossier · expanded modal.
 *
 * When the user toggles "Expand" on the country card, DetailPanel routes
 * the country selection to this modal instead of the floating right
 * panel. The modal sits over a blurred, dimmed backdrop so the map and
 * the other floating panels (Console, LegendBar, PolicyScoreBar) stop
 * competing for attention. Close on ESC, close on backdrop click, close
 * on the X · all three set `rightPanel.wide = false` and re-instates the
 * normal floating dossier.
 *
 * The CountryDetail body lives unchanged inside the modal · the only
 * difference vs the floating mode is the chrome around it (modal layer
 * adds `.ev-modal` to its descendants, which the rail picks up to
 * widen and show labels alongside icons).
 *
 * Portalled up to `.ws`, out of `.ws-canvas`.
 *
 * The canvas is a z-index 10 stacking context, so the layer's z-index 200
 * only ever meant 200 among the canvas's own children. It lost to anything
 * with a higher z-index among the canvas's SIBLINGS, which on the phone
 * shell is the bottom tab bar: the tab bar painted straight over a dialog
 * that declares aria-modal. As a direct child of `.ws` the 200 counts
 * against the tab bar's 40 and the dialog covers the screen, which is what
 * a modal is for.
 *
 * `.ws` rather than <body>, because every colour, line and font in this
 * workspace is a custom property declared on `.ws`. A portal to the body
 * would leave the dossier outside that scope with no palette at all, which
 * is exactly what it looked like: a transparent card with the globe showing
 * through its text. AskLauncher and GuidedTour are lifted out of the canvas
 * for the same stacking reason, and the tour can afford <body> because its
 * stylesheet declares its own fallbacks inline.
 */

/* Portals need a document, so the first render on the server produces
 * nothing and the client fills it in · same latch idiom as the tour. */
const noop = () => () => {};
const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

export default function CountryModal({ children }: { children: ReactNode }) {
    const { rightPanel, setRightPanel } = useWorkspace();
    const mounted = useMounted();
    const close = () => setRightPanel({ ...rightPanel, wide: false });

    /* F2a.1 · trap keyboard focus inside the dialog. Focus moves into
     * the card on open, Tab and Shift+Tab cycle inside, and the hook
     * restores focus to the opener on close. ESC keeps its existing
     * behaviour · the trap's onEscape calls the same `close`, routed
     * through a ref so the trap effect mounts exactly once. */
    const closeRef = useRef(close);
    closeRef.current = close;
    const onTrapEscape = useCallback(() => closeRef.current(), []);
    const trapRef = useFocusTrap<HTMLElement>(true, onTrapEscape);

    /* ESC closes. */
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') close();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rightPanel]);

    /* Lock body scroll while the modal is up. */
    useEffect(() => {
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = prev; };
    }, []);

    if (!mounted) return null;

    return createPortal(
        <AnimatePresence>
            <motion.div
                className="ev-modal-layer ev-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Country dossier"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
            >
                <button
                    className="ev-modal-backdrop"
                    aria-label="Close dossier"
                    onClick={close}
                    type="button"
                />
                <motion.aside
                    ref={trapRef}
                    tabIndex={-1}
                    className="ev-modal-card ws-panel ws-detail"
                    initial={{ opacity: 0, scale: 0.96, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, y: 6 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                >
                    {children}
                    {/* Top-right action cluster · mirrors PanelShell's so
                        the user always finds Compact + Close in the same
                        corner whether the card is floating or expanded. */}
                    <div className="ws-panel-actions">
                        <button
                            type="button"
                            className="ws-panel-btn ws-panel-expand"
                            onClick={close}
                            title="Compact view"
                            aria-label="Compact view"
                        >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                                aria-hidden>
                                <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
                            </svg>
                        </button>
                        <button
                            type="button"
                            className="ws-panel-btn ws-panel-close"
                            onClick={close}
                            title="Close"
                            aria-label="Close"
                        >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                                aria-hidden>
                                <path d="M18 6L6 18M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </motion.aside>
            </motion.div>
        </AnimatePresence>,
        document.querySelector('.ws') ?? document.body,
    );
}
