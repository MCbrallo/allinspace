'use client';

import { useEffect, useRef, useState, type ReactNode, type PointerEvent as ReactPointerEvent } from 'react';
import { useWorkspace } from './workspaceStore';
import { useCompactShell } from '@/lib/useCompactShell';
import { useSheetGesture, type SheetSnap } from './useSheetGesture';

/**
 * Chrome for the right detail panel · drag, collapse and close.
 *
 * (Before the P0.3 cleanup this primitive handled both the left
 *  Console and the right Detail panel. The left branch is gone ·
 *  Tools rail and Atlas country list now mount their own
 *  `FloatingWindow`. PanelShell is right-only and its only consumer
 *  is `DetailPanel`.)
 *
 *   · A subtle top-edge "title bar" doubles as a drag handle.
 *   · A collapse button → folds the panel into a small pill.
 *   · A close (×) button → removes the panel; the next selection
 *     re-opens it automatically (the close action just sets
 *     `closed: true` on `rightPanel`).
 *   · Drag offset (dx, dy) resets on double-click of the title bar.
 *
 * Drag performance: pointer handlers mutate the DOM transform via
 * a ref, NOT through React state on every move. Only on pointer-up
 * does the final offset commit to the store. The previous
 * per-frame state update was visibly laggy because every
 * useWorkspace consumer re-rendered.
 */
/* F2a.1 · while a touch drag is live, eat the browser's scroll gesture
 * so the pointer stream is not cancelled mid-drag. Registered
 * non-passive on pointerdown, removed on pointerup/cancel. The shell
 * has no separate bar element to put `touch-action: none` on (the
 * drag region is the top 44px of the panel itself), so blocking the
 * default touchmove during an active drag is the surgical equivalent
 * that keeps the panel body scrollable by touch. */
function blockTouchScroll(ev: TouchEvent): void {
    ev.preventDefault();
}

export default function PanelShell({
    title, pillContent, extraActions, children,
}: {
    title: string;
    /** Optional richer content shown in the collapsed pill in place of
     *  the plain `title` string · used by DetailPanel to render flags,
     *  orbit dots and badges so a minimised pane reads at a glance. */
    pillContent?: ReactNode;
    /** Optional extra buttons rendered in the top-right action cluster
     *  before the built-in collapse + close, so domain widgets (e.g.
     *  the country dossier's Expand toggle) sit visually next to them
     *  as one coherent corner cluster. */
    extraActions?: ReactNode;
    children: ReactNode;
}) {
    const ws = useWorkspace();
    const layout = ws.rightPanel;
    const setLayout = ws.setRightPanel;
    /* Phone layout · the panel becomes a bottom sheet (see mobile.css) and
     * gives up the two behaviours that only make sense on a surface you
     * arrange: dragging it around, and folding it into a floating pill.
     * A sheet is already where it belongs, and the tab bar under it is
     * already the way out, so a collapsed pill was a third state whose only
     * exit was a target that hover styling had made invisible on touch. */
    const sheet = useCompactShell();

    const shellRef = useRef<HTMLDivElement>(null);

    /* …and takes on the one behaviour that DOES belong to a sheet.
     *
     * Every dossier in the workspace comes through here: a country, a
     * satellite, a launch, a spaceport, a ground station. They were sheets
     * in shape only. The pull that resizes and dismisses a tool sheet did
     * nothing on any of them, so the same gesture worked on the country
     * list and was inert on the country, which is a difference nobody
     * designs and everybody feels.
     *
     * The stop is local state rather than a persisted preference, unlike a
     * tool window's. A dossier is a transient answer to a selection, and
     * nobody wants the height they left the last satellite at applied to
     * the next country they open. It starts full, which is what it was. */
    const [snap, setSnap] = useState<SheetSnap>('full');
    const closeSheet = () => setLayout({ ...layout, closed: true });
    const gesture = useSheetGesture({
        snap,
        /* A dossier has two open heights, not three. The peek stop exists on
         * a tool sheet because a tool is a surface you keep and return to,
         * so folding it to its title bar is a real state. A dossier is one
         * answer to one selection: fold it and there is nothing left of it
         * worth the strip of screen. So a pull past the bottom stop closes
         * it, which is what you wanted anyway. */
        onSnap: next => { if (next === 'peek') closeSheet(); else setSnap(next); },
        onDismiss: closeSheet,
        elRef: shellRef,
    });
    /* Back to full whenever the selection changes · see above.
     *
     * Adjusted during render rather than in an effect. An effect would
     * paint the new dossier once at the height the old one was left at and
     * then correct it, which is a visible jump, and it is the pattern React
     * names for exactly this: state that has to change when a prop does. */
    const [snapFor, setSnapFor] = useState(title);
    if (snapFor !== title) { setSnapFor(title); setSnap('full'); }

    const dragRef = useRef<{
        startX: number; startY: number; baseDx: number; baseDy: number;
        currentDx: number; currentDy: number;
    } | null>(null);
    const [dragging, setDragging] = useState(false);

    const applyTransform = (dx: number, dy: number) => {
        if (!shellRef.current) return;
        shellRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    };

    /* F2a.1 · single clamp used by BOTH the live drag and the resting
     * position, so a stored offset from a wider viewport can never
     * leave the panel off-screen after a resize or on a phone. */
    const clampOffsets = (dx: number, dy: number): { dx: number; dy: number } => {
        if (typeof window === 'undefined') return { dx, dy };
        const rect = shellRef.current?.getBoundingClientRect();
        const w = rect?.width ?? 320;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const minDy = -56;
        const maxDy = Math.max(minDy, vh - 80 - 80);
        /* Horizontal · anchored right · dx in [-(vw - w - 24), 16]. */
        const maxDx = 16;
        const minDx = Math.min(maxDx, -(vw - w - 24));
        return {
            dx: Math.max(minDx, Math.min(dx, maxDx)),
            dy: Math.max(minDy, Math.min(dy, maxDy)),
        };
    };

    const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        const target = e.target as HTMLElement;
        if (target.closest('.ws-panel-btn, button, a, input, textarea, select, [data-no-drag]')) return;
        const rect = shellRef.current?.getBoundingClientRect();
        if (!rect || (e.clientY - rect.top) > 44) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        /* F2a.1 · keep the browser from claiming the touch for scroll
         * mid-drag (no separate bar element to carry touch-action). */
        document.addEventListener('touchmove', blockTouchScroll, { passive: false });
        dragRef.current = {
            startX: e.clientX, startY: e.clientY,
            baseDx: layout.dx, baseDy: layout.dy,
            currentDx: layout.dx, currentDy: layout.dy,
        };
        setDragging(true);
    };
    const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
        const d = dragRef.current;
        if (!d) return;
        const rawDx = d.baseDx + (e.clientX - d.startX);
        const rawDy = d.baseDy + (e.clientY - d.startY);
        const clamped = clampOffsets(rawDx, rawDy);
        d.currentDx = clamped.dx;
        d.currentDy = clamped.dy;
        applyTransform(d.currentDx, d.currentDy);
    };
    const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
        const d = dragRef.current;
        if (!d) return;
        try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch { /* fine */ }
        document.removeEventListener('touchmove', blockTouchScroll);
        dragRef.current = null;
        setDragging(false);
        if (d.currentDx !== layout.dx || d.currentDy !== layout.dy) {
            setLayout({ ...layout, dx: d.currentDx, dy: d.currentDy });
        }
    };
    const onDoubleClick = () => {
        applyTransform(0, 0);
        setLayout({ ...layout, dx: 0, dy: 0 });
    };

    /* F2a.1 · the resting transform is clamped against the CURRENT
     * viewport (not just re-applied) and re-clamped on resize, so a
     * stored offset can never park the panel off-screen. */
    useEffect(() => {
        if (dragging) return;
        const settle = () => {
            const c = clampOffsets(layout.dx, layout.dy);
            applyTransform(c.dx, c.dy);
        };
        settle();
        window.addEventListener('resize', settle);
        return () => window.removeEventListener('resize', settle);
    }, [layout.dx, layout.dy, dragging]);

    /* F2a.1 · never leak the scroll blocker if the shell unmounts
     * mid-drag (the listener is module-level, removal is idempotent). */
    useEffect(() => () => document.removeEventListener('touchmove', blockTouchScroll), []);

    const handleClose = () => setLayout({ ...layout, closed: true });
    const handleCollapse = () => setLayout({ ...layout, collapsed: true });
    const handleExpand = () => setLayout({ ...layout, collapsed: false });
    const handleReopen = () => setLayout({ ...layout, closed: false });

    if (layout.closed) {
        return (
            <button
                className="ws-reopener"
                data-side="right"
                onClick={handleReopen}
                aria-label={`Open ${title}`}
                title={`Open ${title}`}
            >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
                    aria-hidden>
                    <rect x="3" y="4" width="18" height="16" rx="2" />
                    <path d="M9 4v16" />
                </svg>
            </button>
        );
    }

    if (layout.collapsed && !sheet) {
        return (
            <button
                ref={shellRef as unknown as React.RefObject<HTMLButtonElement>}
                className="ws-panel-pill"
                data-side="right"
                style={{ transform: `translate3d(${layout.dx}px, ${layout.dy}px, 0)` }}
                onClick={handleExpand}
                title={`Expand ${title}`}
            >
                <ChevIcon dir="left" />
                {pillContent ?? <span className="ws-panel-pill-l">{title}</span>}
            </button>
        );
    }

    return (
        <div
            ref={shellRef}
            className="ws-panel-shell"
            data-side="right"
            data-dragging={dragging || undefined}
            data-sheet={sheet ? snap : undefined}
            style={{ transform: `translate3d(${layout.dx}px, ${layout.dy}px, 0)` }}
            onPointerDown={sheet ? undefined : onPointerDown}
            onPointerMove={sheet ? undefined : onPointerMove}
            onPointerUp={sheet ? undefined : onPointerUp}
            onPointerCancel={sheet ? undefined : onPointerUp}
            onDoubleClick={sheet ? undefined : onDoubleClick}
        >
            {sheet && (
                /* The same grab handle the tool sheets carry, in the same
                 * place, doing the same thing. A real button, so it is
                 * reachable by keyboard and announced rather than being a
                 * decorative bar that happens to react to a finger. */
                <button
                    type="button"
                    className="ws-fw-grip"
                    onPointerDown={e => { if (e.button === 0) gesture.start(e.clientY); }}
                    onClick={gesture.toggle}
                    aria-label={snap === 'full' ? `Shrink ${title}` : `Expand ${title}`}
                >
                    <span className="ws-fw-grip-bar" aria-hidden />
                </button>
            )}
            {children}
            <div className="ws-panel-actions" aria-hidden={false}>
                {extraActions}
                <button type="button" className="ws-panel-btn ws-panel-collapse"
                    onClick={handleCollapse}
                    title={`Collapse ${title}`}
                    aria-label={`Collapse ${title}`}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                        aria-hidden>
                        <path d="M5 12h14" />
                    </svg>
                </button>
                <button type="button" className="ws-panel-btn ws-panel-close"
                    onClick={handleClose}
                    title={`Close ${title}`}
                    aria-label={`Close ${title}`}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                        aria-hidden>
                        <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                </button>
            </div>
        </div>
    );
}

function ChevIcon({ dir }: { dir: 'left' | 'right' }) {
    const d = dir === 'left' ? 'M15 18l-6-6 6-6' : 'M9 6l6 6-6 6';
    return (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d={d} />
        </svg>
    );
}
