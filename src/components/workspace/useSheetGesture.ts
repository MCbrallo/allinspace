'use client';

import { useCallback, useRef, type RefObject } from 'react';

/**
 * The bottom sheet gesture, in one place.
 *
 * Two different primitives put a sheet on a phone screen: `FloatingWindow`,
 * which is every tool surface, and `PanelShell`, which is every dossier
 * (a country, a satellite, a launch, a spaceport, a ground station). They
 * have nothing else in common and no shared ancestor, so the pull gesture
 * lived in one of them and the other had only a close button. That is the
 * kind of difference nobody designs and everybody feels: the same downward
 * pull worked on the country list and did nothing on the country.
 *
 * So the gesture is a module rather than a method. Both call it, both get
 * the same three stops, the same thresholds and the same behaviour on
 * release, and a change to how a sheet feels is one edit.
 *
 * What it does NOT own: how tall each stop is, and where the snap is
 * stored. Those belong to the caller, because a tool sheet persists its
 * height across visits and a dossier does not.
 */

export type SheetSnap = 'peek' | 'half' | 'full';

/** One stop up the ladder, or the same stop at the top. */
export function snapUp(s: SheetSnap): SheetSnap {
    return s === 'peek' ? 'half' : 'full';
}
/** One stop down the ladder, or the same stop at the bottom. */
export function snapDown(s: SheetSnap): SheetSnap {
    return s === 'full' ? 'half' : 'peek';
}

interface Options {
    /** Where the sheet is now. */
    snap: SheetSnap;
    /** Move it to a stop. */
    onSnap: (next: SheetSnap) => void;
    /** Send it away · a firm pull down, not a step. */
    onDismiss: () => void;
    /** The element that follows the finger. */
    elRef: RefObject<HTMLElement | null>;
}

/** Past this, on release, the sheet goes rather than stepping down. */
const DISMISS = 108;
/** Past this, on release, the sheet steps one stop. */
const STEP = 34;

export function useSheetGesture({ snap, onSnap, onDismiss, elRef }: Options) {
    /* The grip is both the thing you drag and the thing you tap, and a
     * pointer sequence that ends on it fires a click as well. So a pull down
     * to the shorter height was immediately undone by the tap handler
     * putting it back: the sheet moved and returned, which reads as the
     * gesture being refused. A pull that actually travelled swallows the
     * click that follows it. */
    const travelled = useRef(false);
    /**
     * Begin a pull. Call from pointerdown with the pointer's clientY.
     *
     * The sheet follows the finger while the pointer is down. That is not
     * decoration: the earlier version snapped on release and gave nothing
     * back in between, so a pull that was working read as a pull being
     * ignored, and people reached for a close button they could not see.
     */
    const start = useCallback((startY: number): void => {
        const el = elRef.current;
        travelled.current = false;
        /* clientY is in screen pixels; a transform assigned inside this
         * document is multiplied by `html { zoom }` before it paints.
         * Divide it out or the sheet trails the finger by a tenth. */
        const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
        let dy = 0;
        let raf = 0;
        const paint = (): void => {
            raf = 0;
            /* Downward only. Dragging up is how the sheet grows and the
             * height it grows to is the stylesheet's to decide, so there is
             * nothing sensible to preview in that direction. */
            if (el) {
                el.style.setProperty(
                    'transform',
                    `translateY(${Math.max(0, dy) / zoom}px)`,
                    /* !important, because a sheet's entrance animation is
                     * declared `both` and a filled animation value outranks
                     * a plain inline style. Without the flag the sheet sits
                     * at translateY(0) and never follows the finger. */
                    'important',
                );
            }
        };
        const onMove = (ev: PointerEvent): void => {
            dy = ev.clientY - startY;
            if (Math.abs(dy) > 6) travelled.current = true;
            if (!raf) raf = requestAnimationFrame(paint);
        };
        const onUp = (): void => {
            document.removeEventListener('pointermove', onMove);
            document.removeEventListener('pointerup', onUp);
            document.removeEventListener('pointercancel', onUp);
            if (raf) cancelAnimationFrame(raf);
            if (el) { el.style.removeProperty('transform'); delete el.dataset.dragging; }
            if (dy > DISMISS) onDismiss();
            else if (dy > STEP) onSnap(snapDown(snap));
            else if (dy < -STEP) onSnap(snapUp(snap));
        };
        if (el) el.dataset.dragging = 'sheet';
        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
        document.addEventListener('pointercancel', onUp);
    }, [snap, onSnap, onDismiss, elRef]);

    /** Tap the grip · walk the two open heights, or open a peeked sheet. */
    const toggle = useCallback((): void => {
        if (travelled.current) { travelled.current = false; return; }
        onSnap(snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'half');
    }, [snap, onSnap]);

    return { start, toggle };
}
