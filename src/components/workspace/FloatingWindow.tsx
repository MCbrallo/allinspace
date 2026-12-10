'use client';

import {
    useCallback, useEffect, useRef, useState,
    type PointerEvent as ReactPointerEvent, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useCompactShell } from '@/lib/useCompactShell';
import { useSheetGesture, type SheetSnap } from './useSheetGesture';

/**
 * FloatingWindow · drag, resize and minimise.
 *
 * Rewrite from scratch. Earlier versions computed an absolute x from
 * `window.innerWidth - defaultW - rightGap` and that drifted in stale
 * localStorage scenarios. This version stores a `side` ('left' |
 * 'right') and an `offset` in px FROM THAT EDGE. CSS uses the same
 * property: `left: offset` or `right: offset`. The window's right
 * edge IS the viewport's right edge minus the offset · no math, no
 * margins can sneak in.
 *
 * Drag / resize update `offset` (and `top`, `w`, `h`) directly. No
 * clamp other than a minimum size and a tiny floor so the title
 * stays grabbable.
 *
 * State is persisted under `fwA:<id>` · a fresh prefix that resets
 * any older positions.
 */

const PREFIX = 'fwF:';

interface State {
    side: 'left' | 'right';
    /** px from the anchor edge (left or right of the viewport). */
    offset: number;
    /** px from the top of the viewport. */
    top: number;
    w: number;
    h: number;
    minimized: boolean;
    closed: boolean;
    /** Phone only · the sheet's snap. false is the half-height resting
     *  state, true is the tall one. Ignored by the desktop layout, which
     *  owns its geometry through w/h. Persisted so a window a visitor
     *  pulled open stays open the next time they reach for it. */
    full?: boolean;
}

export interface FloatingWindowProps {
    id: string;
    title: string;
    subtitle?: ReactNode;
    /** Optional element rendered inside the title bar BEFORE the
     *  title block. Used by tools that need a tertiary inline
     *  control (e.g. Atlas's back-to-tools chevron). */
    leadingAction?: ReactNode;
    /** Anchor edge for the first paint · 'right' (default) anchors
     *  the right edge of the window N px from the right of the
     *  viewport, 'left' anchors the left edge. */
    defaultSide?: 'left' | 'right';
    /** Pixels from the anchor edge for the first paint. */
    defaultOffset?: number;
    defaultTop: number;
    defaultW: number;
    defaultH: number;
    /** When true, ignore `defaultTop` and centre the window
     *  vertically in the viewport on first paint. */
    centerY?: boolean;
    minW?: number;
    minH?: number;
    /** Set to false to disable resize · the resize handles and SE
     *  corner grip are skipped. Drag still works. Defaults to true. */
    resizable?: boolean;
    /** F2a.1 · when true, the window mounts folded to its reopener
     *  pill instead of open. Honored ONLY when no persisted geometry
     *  exists for this id · once the user has touched the window, the
     *  saved state is the source of truth. Used by the Briefing feed
     *  windows on small viewports so the globe is not buried under
     *  stacked windows at mount. */
    defaultMinimized?: boolean;
    children: ReactNode;
}

/* Aggressive one-time sweep · drops any stale localStorage entry
 * from earlier FloatingWindow rewrites so the new defaults take
 * effect cleanly. Runs on every mount because under HMR a module
 * level flag would survive across edits and skip the sweep. */
function nukeLegacy(): void {
    if (typeof window === 'undefined') return;
    try {
        const ls = window.localStorage;
        const drop: string[] = [];
        for (let i = 0; i < ls.length; i++) {
            const k = ls.key(i);
            if (!k) continue;
            if ((k.startsWith('ws-fw') || k.startsWith('fw'))
                && !k.startsWith(PREFIX)) {
                drop.push(k);
            }
        }
        for (const k of drop) ls.removeItem(k);
    } catch { /* ignore */ }
}

export default function FloatingWindow({
    id, title, subtitle,
    leadingAction,
    defaultSide = 'right',
    defaultOffset = 20,
    defaultTop, defaultW, defaultH,
    centerY = false,
    minW = 260, minH = 180,
    resizable = true,
    defaultMinimized = false,
    children,
}: FloatingWindowProps) {
    const [s, setS] = useState<State | null>(null);
    const elRef = useRef<HTMLDivElement | null>(null);
    /* Phone layout · the window becomes a bottom sheet. Geometry then
     * belongs to the stylesheet (full bleed, docked above the tab bar,
     * snapped to a height) rather than to the drag state, so every inline
     * position below is withheld and the drag handlers change job: side to
     * side means nothing on a sheet, up and down changes the snap. */
    const sheet = useCompactShell();

    /* Hydrate on mount. */
    useEffect(() => {
        nukeLegacy();
        /* When `centerY` is set, compute a top that places the
         * window in the vertical centre of the viewport on first
         * paint, biased ~60 px downward so the window doesn't sit
         * uncomfortably high against the topbar. Saved positions
         * still win · the user's drag is the source of truth once
         * it exists. */
        const CENTER_Y_BIAS = 60;
        const initialTop = centerY
            ? Math.max(60, Math.round((window.innerHeight - defaultH) / 2) + CENTER_Y_BIAS)
            : defaultTop;
        const fallback: State = {
            side: defaultSide,
            offset: defaultOffset,
            top: initialTop,
            w: defaultW,
            h: defaultH,
            minimized: false,
            /* F2a.1 · `defaultMinimized` folds the window to its
             * reopener pill on first paint. Only the fallback honours
             * it · any persisted entry below wins. */
            closed: defaultMinimized,
            full: false,
        };
        let initial: State = fallback;
        try {
            const raw = window.localStorage.getItem(`${PREFIX}${id}`);
            if (raw) {
                const p = JSON.parse(raw);
                initial = {
                    side: p.side === 'left' ? 'left' : 'right',
                    offset: typeof p.offset === 'number' ? p.offset : defaultOffset,
                    top:    typeof p.top    === 'number' ? p.top    : defaultTop,
                    w:      typeof p.w      === 'number' ? p.w      : defaultW,
                    h:      typeof p.h      === 'number' ? p.h      : defaultH,
                    minimized: !!p.minimized,
                    closed:    !!p.closed,
                    full:      !!p.full,
                };
            }
        } catch { /* corrupt JSON · fall through to fallback */ }
        /* Floor sizes, ceiling height so the zoom controls strip at
         * the bottom right stays visible (~64 px safe zone). Top
         * floored at 60 so the topbar stays clear. Offsets can be
         * negative · that lets the user park the window partially
         * off-screen if they want.
         *
         * FASE 0 · the height floor below is load-bearing for the
         * persistence trap: a returning user with a stale-short
         * persisted h (e.g. the old Tools rail h=256 saved under
         * `fwF:tools-rail`) is clamped UP to the component's current
         * minH, so a bumped minH/defaultH protects returning users,
         * not just first-time visitors — no PREFIX bump needed.
         * Resizable windows are unaffected: their persisted h is
         * always >= their minH, so max(persisted h, minH) keeps it. */
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        const bottomSafe = 64;
        const sideMargin = 8;
        initial.w = Math.max(minW, initial.w);
        /* Viewport WIDTH ceiling · clamp the window so it can never be
         * wider than the screen minus a small margin on each edge. Without
         * this a defaultW/persisted-w wider than a narrow viewport (e.g.
         * JurisdictionSim 360 on a 390px phone) spilled across the country
         * rail. The ceiling never goes below minW so a tiny viewport keeps
         * the window usable (it can run partially off-screen, but x is
         * clamped below so the title bar stays grabbable). */
        initial.w = Math.min(initial.w, Math.max(minW, vw - 2 * sideMargin));
        initial.h = Math.max(minH, initial.h);
        initial.top = Math.max(60, initial.top);
        /* Clamp the anchored offset so the window body stays on-screen at
         * the first paint · the opposite edge keeps at least `sideMargin`
         * of the window visible, and the offset never pushes the window
         * fully past either edge. offset is measured from `side`'s edge. */
        const maxOffset = Math.max(0, vw - initial.w - sideMargin);
        initial.offset = Math.min(Math.max(sideMargin, initial.offset), maxOffset);
        const maxH = Math.max(minH, vh - initial.top - bottomSafe);
        if (initial.h > maxH) initial.h = maxH;
        setS(initial);
    }, [id, defaultSide, defaultOffset, defaultTop, defaultW, defaultH, centerY, minW, minH, defaultMinimized]);

    const save = (next: State): void => {
        setS(next);
        try { window.localStorage.setItem(`${PREFIX}${id}`, JSON.stringify(next)); } catch { /* ignore */ }
    };

    /* ── Drag ─────────────────────────────────────────────────────
     * pointerdown attaches pointermove + pointerup to the document
     * so the gesture survives the pointer leaving the source element.
     * pendingState is committed on rAF · one DOM write per frame. */
    type ResizeEdge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
    type DragMode = 'move' | { resize: ResizeEdge };

    const cursorFor = (m: DragMode): string => {
        if (m === 'move') return 'grabbing';
        switch (m.resize) {
            case 'n': case 's': return 'ns-resize';
            case 'e': case 'w': return 'ew-resize';
            case 'ne': case 'sw': return 'nesw-resize';
            case 'nw': case 'se': return 'nwse-resize';
        }
    };

    const startDrag = (startCX: number, startCY: number, mode: DragMode): void => {
        if (!s) return;
        const baseSide = s.side;
        const baseOffset = s.offset;
        const baseTop = s.top;
        const baseW = s.w;
        const baseH = s.h;
        const el = elRef.current;
        if (el) el.dataset.dragging = mode === 'move' ? 'move' : 'resize';
        document.body.style.userSelect = 'none';
        document.body.style.cursor = cursorFor(mode);

        let pSide = baseSide;
        let pOffset = baseOffset;
        let pTop = baseTop;
        let pW = baseW;
        let pH = baseH;
        let rafPending = false;

        const apply = (): void => {
            rafPending = false;
            if (!el) return;
            /* Switch anchor side dynamically · if the user dragged
             * the window past the viewport midline, reanchor to the
             * closer edge so resizes from the far edge stay sane. */
            if (pSide === 'left') {
                el.style.left = `${pOffset}px`;
                el.style.right = 'auto';
            } else {
                el.style.right = `${pOffset}px`;
                el.style.left = 'auto';
            }
            el.style.top = `${pTop}px`;
            el.style.width = `${pW}px`;
            el.style.height = `${pH}px`;
        };

        const onMove = (ev: PointerEvent): void => {
            const vw = window.innerWidth;
            const dx = ev.clientX - startCX;
            const dy = ev.clientY - startCY;
            if (mode === 'move') {
                /* Convert offset to an absolute left in px first,
                 * then back to whichever side we want to keep as
                 * the anchor. While dragging we always anchor to
                 * 'left' so the math is straightforward; the side
                 * settles on pointerup based on which half of the
                 * viewport the window ends up in. */
                const leftAbs = baseSide === 'left'
                    ? baseOffset + dx
                    : vw - baseOffset - baseW + dx;
                const rightAbs = vw - leftAbs - baseW;
                /* Decide the anchor: closer edge wins. Equidistant
                 * defaults to 'right' (keeps the launches/news rail
                 * sticky to the right). */
                if (leftAbs < rightAbs) {
                    pSide = 'left';
                    pOffset = Math.max(-(baseW - 80), leftAbs);
                } else {
                    pSide = 'right';
                    pOffset = Math.max(-(baseW - 80), rightAbs);
                }
                pTop = Math.max(60, baseTop + dy);
            } else {
                const edge = mode.resize;
                const grabsN = edge === 'n' || edge === 'ne' || edge === 'nw';
                const grabsS = edge === 's' || edge === 'se' || edge === 'sw';
                const grabsE = edge === 'e' || edge === 'ne' || edge === 'se';
                const grabsW = edge === 'w' || edge === 'nw' || edge === 'sw';

                /* Compute new size first, then adjust offset so the
                 * OPPOSITE edge stays put. Anchor side decides which
                 * offset moves: when anchored 'right', grabbing E
                 * changes the offset (window shifts left); grabbing
                 * W changes the size only. Mirror for 'left'. */
                if (grabsS) pH = Math.max(minH, baseH + dy);
                if (grabsN) {
                    const newH = Math.max(minH, baseH - dy);
                    const dh = newH - baseH;
                    pH = newH;
                    pTop = Math.max(60, baseTop - dh);
                }
                if (baseSide === 'right') {
                    if (grabsW) {
                        // Far edge from the anchor · only size changes.
                        pW = Math.max(minW, baseW - dx);
                    }
                    if (grabsE) {
                        // Anchor edge · size grows AND offset shrinks
                        // (window pushes against the right edge).
                        const newW = Math.max(minW, baseW + dx);
                        const dw = newW - baseW;
                        pW = newW;
                        pOffset = baseOffset - dw;
                    }
                } else {
                    if (grabsE) {
                        pW = Math.max(minW, baseW + dx);
                    }
                    if (grabsW) {
                        const newW = Math.max(minW, baseW - dx);
                        const dw = newW - baseW;
                        pW = newW;
                        pOffset = baseOffset - dw;
                    }
                }
            }
            if (!rafPending) {
                rafPending = true;
                requestAnimationFrame(apply);
            }
        };

        const onUp = (): void => {
            document.removeEventListener('pointermove', onMove);
            document.removeEventListener('pointerup', onUp);
            document.removeEventListener('pointercancel', onUp);
            document.body.style.userSelect = '';
            document.body.style.cursor = '';
            if (el) delete el.dataset.dragging;
            save({
                side: pSide,
                offset: pOffset,
                top: pTop,
                w: pW,
                h: pH,
                minimized: s.minimized,
                closed: s.closed,
            });
        };

        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
        document.addEventListener('pointercancel', onUp);
    };

    /* ── Sheet snap · the phone gesture ───────────────────────────
     * Owned by `useSheetGesture`, shared with PanelShell so a tool sheet
     * and a dossier answer the same pull in the same way. This side keeps
     * what is genuinely its own: which stop the window is at, expressed in
     * the two flags it already persists, and what "dismiss" means for a
     * window that has a reopener pill waiting in the dock. */
    const sheetSnap: SheetSnap = s?.minimized ? 'peek' : s?.full ? 'full' : 'half';
    const applySnap = useCallback((next: SheetSnap) => {
        setS(cur => {
            if (!cur) return cur;
            const out: State = { ...cur, minimized: next === 'peek', full: next === 'full' };
            try { window.localStorage.setItem(`${PREFIX}${id}`, JSON.stringify(out)); } catch { /* ignore */ }
            return out;
        });
    }, [id]);
    const dismissSheet = useCallback(() => {
        setS(cur => {
            if (!cur) return cur;
            const out: State = { ...cur, closed: true, minimized: false, full: false };
            try { window.localStorage.setItem(`${PREFIX}${id}`, JSON.stringify(out)); } catch { /* ignore */ }
            return out;
        });
    }, [id]);
    const gesture = useSheetGesture({
        snap: sheetSnap, onSnap: applySnap, onDismiss: dismissSheet, elRef,
    });

    const onBarDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
        if (e.button !== 0) return;
        const t = e.target as HTMLElement;
        if (t.closest('.ws-fw-btn, button, a, input, textarea, select, [data-no-drag]')) return;
        if (sheet) { gesture.start(e.clientY); return; }
        e.preventDefault();
        startDrag(e.clientX, e.clientY, 'move');
    };
    const makeEdgeDown = (edge: ResizeEdge) =>
        (e: ReactPointerEvent<HTMLDivElement>): void => {
            if (e.button !== 0) return;
            e.stopPropagation();
            e.preventDefault();
            startDrag(e.clientX, e.clientY, { resize: edge });
        };
    const onResizeNDown = makeEdgeDown('n');
    const onResizeSDown = makeEdgeDown('s');
    const onResizeEDown = makeEdgeDown('e');
    const onResizeWDown = makeEdgeDown('w');
    const onResizeNEDown = makeEdgeDown('ne');
    const onResizeNWDown = makeEdgeDown('nw');
    const onResizeSEDown = makeEdgeDown('se');
    const onResizeSWDown = makeEdgeDown('sw');

    if (!s) return null;

    /* Closed, on a phone · the pill is not draggable and does not float.
     * Every closed window puts its pill in one strip docked directly above
     * the tab bar, so two folded windows sit side by side instead of one
     * landing on top of the other (the Briefing pair did exactly that, and
     * the second pill hung off the right edge of a 390px screen). The strip
     * is a portal target rendered by the workspace shell; if it is not in
     * the document yet the pill simply waits for the next paint. */
    if (s.closed && sheet) {
        const dock = typeof document !== 'undefined'
            ? document.getElementById('ws-dock')
            : null;
        if (!dock) return null;
        return createPortal(
            <button
                type="button"
                className="ws-fw-reopener is-docked"
                data-fw-id={id}
                onClick={() => save({ ...s, closed: false })}
                aria-label={`Open ${title}`}
            >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="1.8"
                    strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <rect x="3" y="4" width="18" height="16" rx="2" />
                    <path d="M3 9h18" />
                </svg>
                <span className="ws-fw-reopener-label">{title}</span>
            </button>,
            dock,
        );
    }

    /* Closed · render a small reopener pill that can be dragged. */
    if (s.closed) {
        const onPillDown = (e: ReactPointerEvent<HTMLButtonElement>): void => {
            if (e.button !== 0) return;
            e.preventDefault();
            const startCX = e.clientX;
            const startCY = e.clientY;
            const baseSide = s.side;
            const baseOffset = s.offset;
            const baseTop = s.top;
            let moved = false;
            let pSide = baseSide, pOffset = baseOffset, pTop = baseTop;
            document.body.style.userSelect = 'none';
            document.body.style.cursor = 'grabbing';
            const onMove = (ev: PointerEvent): void => {
                const dx = ev.clientX - startCX;
                const dy = ev.clientY - startCY;
                if (!moved && Math.hypot(dx, dy) > 4) moved = true;
                if (!moved) return;
                const vw = window.innerWidth;
                const pillW = 140;
                const leftAbs = baseSide === 'left'
                    ? baseOffset + dx
                    : vw - baseOffset - pillW + dx;
                const rightAbs = vw - leftAbs - pillW;
                if (leftAbs < rightAbs) { pSide = 'left'; pOffset = leftAbs; }
                else                    { pSide = 'right'; pOffset = rightAbs; }
                pTop = Math.max(60, baseTop + dy);
                const el = elRef.current;
                if (el) {
                    el.style.top = `${pTop}px`;
                    if (pSide === 'left') { el.style.left = `${pOffset}px`; el.style.right = 'auto'; }
                    else                  { el.style.right = `${pOffset}px`; el.style.left = 'auto'; }
                }
            };
            const onUp = (): void => {
                document.removeEventListener('pointermove', onMove);
                document.removeEventListener('pointerup', onUp);
                document.removeEventListener('pointercancel', onUp);
                document.body.style.userSelect = '';
                document.body.style.cursor = '';
                if (moved) save({ ...s, side: pSide, offset: pOffset, top: pTop });
                else       save({ ...s, closed: false });
            };
            document.addEventListener('pointermove', onMove);
            document.addEventListener('pointerup', onUp);
            document.addEventListener('pointercancel', onUp);
        };
        return (
            <button
                type="button"
                ref={elRef as unknown as React.RefObject<HTMLButtonElement>}
                className="ws-fw-reopener"
                data-fw-id={id}
                onPointerDown={onPillDown}
                title={`Drag to move · click to reopen ${title}`}
                aria-label={`Drag to move or click to reopen ${title}`}
                style={{
                    ...(s.side === 'left'
                        ? { left: s.offset }
                        : { right: s.offset }),
                    top: s.top,
                }}
            >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="1.8"
                    strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <rect x="3" y="4" width="18" height="16" rx="2" />
                    <path d="M3 9h18" />
                </svg>
                <span className="ws-fw-reopener-label">{title}</span>
            </button>
        );
    }

    /* On a phone the stylesheet owns every dimension · handing it the
     * drag state's left/top/width/height as inline styles would beat the
     * sheet rules (inline always wins) and put the box back where it was
     * unusable. `data-sheet` publishes the snap so CSS can pick a height. */
    return (
        <div
            ref={elRef}
            className="ws-fw"
            data-fw-id={id}
            data-minimized={s.minimized || undefined}
            data-sheet={sheet ? sheetSnap : undefined}
            style={sheet ? undefined : {
                ...(s.side === 'left'
                    ? { left: s.offset }
                    : { right: s.offset }),
                top: s.top,
                width: s.w,
                height: s.minimized ? undefined : s.h,
                /* The window's own top, exported so CSS can work out how much
                 * room is left below it. A phone-width rule uses this to keep
                 * the window clear of the bottom chrome that publishes its
                 * height (the consent banner, the Atlas metric picker), which
                 * a fixed 64px safe zone could not: the rail ran to the floor
                 * and its country rows scrolled behind the picker, printing
                 * text over text. */
                ['--fw-top' as string]: `${s.top}px`,
            }}
        >
            {sheet && (
                /* The grab handle · the sheet's one affordance. Tapping it
                 * toggles the two open heights, dragging it walks all three
                 * stops. It is a real button so it is reachable by keyboard
                 * and announced, not a decorative bar. */
                <button
                    type="button"
                    className="ws-fw-grip"
                    onPointerDown={e => { if (e.button === 0) gesture.start(e.clientY); }}
                    onClick={gesture.toggle}
                    aria-label={s.full ? `Shrink ${title}` : `Expand ${title}`}
                >
                    <span className="ws-fw-grip-bar" aria-hidden />
                </button>
            )}
            <div className="ws-fw-bar" onPointerDown={onBarDown} title={sheet ? undefined : 'Drag to move'}>
                {leadingAction ? (
                    <div className="ws-fw-lead" data-no-drag>{leadingAction}</div>
                ) : null}
                <div className="ws-fw-titles">
                    <p className="ws-fw-title">{title}</p>
                    {subtitle && <p className="ws-fw-subtitle">{subtitle}</p>}
                </div>
                <div className="ws-fw-actions">
                    <button
                        type="button"
                        className="ws-fw-btn"
                        onClick={() => save({ ...s, minimized: !s.minimized })}
                        aria-label={s.minimized ? `Expand ${title}` : `Minimise ${title}`}
                        title={s.minimized ? 'Expand' : 'Minimise'}
                    >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="2.2"
                            strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d={s.minimized ? 'M5 12h14M12 5v14' : 'M5 12h14'} />
                        </svg>
                    </button>
                    <button
                        type="button"
                        className="ws-fw-btn ws-fw-btn-close"
                        onClick={() => save({ ...s, closed: true })}
                        aria-label={`Close ${title}`}
                        title="Close"
                    >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="2.2"
                            strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M6 6l12 12M18 6l-12 12" />
                        </svg>
                    </button>
                </div>
            </div>
            {!s.minimized && (
                <div className="ws-fw-body">
                    {children}
                </div>
            )}
            {!s.minimized && resizable && !sheet && (
                <>
                    <div className="ws-fw-resize-n"  onPointerDown={onResizeNDown}  aria-hidden />
                    <div className="ws-fw-resize-s"  onPointerDown={onResizeSDown}  aria-hidden />
                    <div className="ws-fw-resize-e"  onPointerDown={onResizeEDown}  aria-hidden />
                    <div className="ws-fw-resize-w"  onPointerDown={onResizeWDown}  aria-hidden />
                    <div className="ws-fw-resize-ne" onPointerDown={onResizeNEDown} aria-hidden />
                    <div className="ws-fw-resize-nw" onPointerDown={onResizeNWDown} aria-hidden />
                    <div className="ws-fw-resize-sw" onPointerDown={onResizeSWDown} aria-hidden />
                    <div
                        className="ws-fw-resize ws-fw-resize-se"
                        onPointerDown={onResizeSEDown}
                        title="Drag to resize"
                        aria-hidden
                    >
                        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                            <path d="M3 13 L13 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                            <path d="M7 13 L13 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                            <path d="M11 13 L13 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                        </svg>
                    </div>
                </>
            )}
        </div>
    );
}
