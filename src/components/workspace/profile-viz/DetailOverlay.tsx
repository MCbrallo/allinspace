'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { FactCardSource } from './FactCard';

/**
 * DetailOverlay · the generic drill-down modal of the v4 dossier.
 *
 * The card-grid architecture replaces sub-tab navigation: each top
 * tab shows a fixed grid of IntelCards (summary metrics) and any
 * card opens a DetailOverlay with the full context · treaty matrix,
 * stacked area chart, astronaut chronology, ground-station map,
 * etc. The overlay is a single rich view · no internal tabs · close
 * to return to the dossier grid.
 *
 * Generalises `InfraMapOverlay` (kept as a specialised wrapper).
 * The body accepts any React node so each consumer composes what
 * it needs (charts, lists, maps, mixed).
 *
 * Constraints honoured:
 *  · Backdrop dim + blur · same chrome as CountryModal
 *  · ESC closes · backdrop click closes · close button
 *  · ARIA dialog · screen-reader-friendly
 *  · Three width presets: narrow / medium / wide
 *  · Body scrolls vertically when content overflows · the dossier
 *    grid behind stays no-scroll
 */

export interface DetailOverlayProps {
    /** Short uppercase category tag · "Capability · legal framework" */
    eyebrow: string;
    /** Serif headline · "Treaty memberships · UN + multilateral" */
    title: string;
    /** ISO3 of the country in focus · shown as a prefix breadcrumb */
    iso3?: string;
    /** Optional attribution at the bottom of the card */
    source?: FactCardSource;
    /** Width preset · narrow ≈ 640 px, medium ≈ 920 px, wide ≈ 1180 px,
     *  xwide ≈ near-full viewport (for editorial grids with 3+ rows). */
    width?: 'narrow' | 'medium' | 'wide' | 'xwide';
    /** Close callback · invoked from ESC, backdrop, close button */
    onClose: () => void;
    children: ReactNode;
}

const WIDTH_PX: Record<NonNullable<DetailOverlayProps['width']>, string> = {
    narrow: 'min(640px, calc(100vw - 64px))',
    medium: 'min(920px, calc(100vw - 64px))',
    wide:   'min(1180px, calc(100vw - 64px))',
    /* The overlay container has padding:32px on each side, so usable
     * horizontal space is 100vw - 64px. Match it exactly so flex
     * doesn't squeeze the card · still effectively full-bleed. */
    xwide:  'calc(100vw - 64px)',
};

export function DetailOverlay({
    eyebrow, title, iso3, source, width = 'medium', onClose, children,
}: DetailOverlayProps) {
    const layerRef = useRef<HTMLDivElement | null>(null);

    /* ESC closes, and Tab stays inside.
     *
     * The dialog role and aria-modal have been here for a while, which made
     * this look finished. It was not: aria-modal tells a screen reader that
     * the rest of the page is inert, but it does nothing to the tab order,
     * so Tab walked straight out of the open dialog and into the page
     * behind it while the reader was still being told that page did not
     * exist. Focus is now captured on open, cycled on Tab, and handed back
     * to whatever opened the dialog on close · that last half is the one
     * usually left out, and without it the reader is dropped at the top of
     * the document. */
    useEffect(() => {
        const opener = document.activeElement as HTMLElement | null;
        const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), '
            + 'select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

        const focusables = () => {
            const root = layerRef.current;
            if (!root) return [] as HTMLElement[];
            return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))
                .filter(el => el.offsetParent !== null || el === document.activeElement);
        };

        /* Move focus in, preferring the first real control over the backdrop
         * button, which is a close target rather than something to read. */
        const first = focusables().find(el => !el.classList.contains('pv-detail-backdrop'));
        (first ?? layerRef.current)?.focus?.();

        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') { onClose(); return; }
            if (e.key !== 'Tab') return;
            const items = focusables();
            if (!items.length) { e.preventDefault(); return; }
            const firstEl = items[0];
            const lastEl = items[items.length - 1];
            const active = document.activeElement as HTMLElement | null;
            if (e.shiftKey && (active === firstEl || !layerRef.current?.contains(active))) {
                e.preventDefault(); lastEl.focus();
            } else if (!e.shiftKey && (active === lastEl || !layerRef.current?.contains(active))) {
                e.preventDefault(); firstEl.focus();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('keydown', onKey);
            opener?.focus?.();
        };
    }, [onClose]);

    return (
        <AnimatePresence>
            <motion.div
                ref={layerRef}
                tabIndex={-1}
                className="pv-detail-overlay"
                role="dialog"
                aria-modal="true"
                aria-label={title}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
            >
                <button
                    type="button"
                    className="pv-detail-backdrop"
                    aria-label="Close detail"
                    onClick={onClose}
                />
                <motion.div
                    className="pv-detail-card"
                    style={{
                        width: WIDTH_PX[width],
                        maxWidth: WIDTH_PX[width],
                        flexShrink: 0,
                    }}
                    initial={{ opacity: 0, scale: 0.96, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, y: 6 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                >
                    <header className="pv-detail-head">
                        <div className="pv-detail-head-text">
                            <p className="pv-detail-eyebrow">
                                {iso3 ? <span>{iso3}<span style={{ color: 'var(--line)', margin: '0 6px' }}>·</span></span> : null}
                                {eyebrow}
                            </p>
                            <h2 className="pv-detail-title">{title}</h2>
                        </div>
                        <button
                            type="button"
                            className="pv-detail-close"
                            onClick={onClose}
                            aria-label="Close"
                            title="Close (Esc)"
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"
                                aria-hidden>
                                <path d="M18 6L6 18M6 6l12 12" />
                            </svg>
                        </button>
                    </header>

                    <div className="pv-detail-body">
                        {children}
                    </div>

                    {source && (
                        <footer className="pv-detail-foot">
                            {typeof source === 'string' ? source : (
                                <a
                                    href={source.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="pv-src-link"
                                >
                                    {source.label}
                                </a>
                            )}
                        </footer>
                    )}
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
}
