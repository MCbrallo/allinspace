'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useWorkspace, type ToolId } from './workspaceStore';
import { isEmbedded } from '@/lib/embed';
import { useCompactShell } from '@/lib/useCompactShell';
import './guided-tour.css';
import { useFocusTrap } from '@/lib/useFocusTrap';

/**
 * Guided spotlight tour · the first-run orientation.
 *
 * Dims the whole workspace and lights one real element at a time, with an
 * elegant callout (a caret points from the card to the lit spot) explaining
 * that piece and what it does. It walks the full surface: the tools rail and
 * each of the six tools, the globe, settings, the help button, then a final
 * quick-start that opens a tool so the visitor lands in motion.
 *
 * Runs once on first visit (persisted `seenOnboarding`) and reopens from the
 * topbar help button. Dependency-free: the dim is a vast box-shadow spread
 * from a transparent hole at the target's live bounding rect (re-measured on
 * resize and step change). Honours prefers-reduced-motion and dark mode;
 * Skip · Esc · any path dismiss and mark seen.
 */

type Placement = 'center' | 'right' | 'below-left';

interface Step {
    kind: 'intro' | 'spotlight' | 'final';
    selector?: string;
    placement: Placement;
    eyebrow?: string;
    title: string;
    body?: string;
    /** Replaces `body` under the mobile breakpoint.
     *
     * Only where the desktop sentence would be false on a phone, never for
     * the sake of shorter copy. A tour that describes a rail down the left
     * side, a dossier that opens on the right, a scroll wheel and a ctrl
     * key is describing a screen the reader is not holding, and the whole
     * point of the walkthrough is that it matches what is in front of
     * them. Steps without one keep the single body on both. */
    mobileBody?: string;
}

const STEPS: Step[] = [
    {
        kind: 'intro',
        placement: 'center',
        eyebrow: 'Welcome',
        title: 'ALL IN SPACE',
        body: 'Space intelligence for every country, on one living globe. Countries, companies, launches, satellites, regulation and Earth observation in one workspace, every figure carrying its source. Here is a quick walk through everything.',
    },
    {
        kind: 'spotlight',
        selector: '[data-fw-id="tools-rail"]',
        placement: 'right',
        eyebrow: 'The tools',
        title: 'Six lenses, one globe',
        body: 'This rail switches the whole workspace between six tools. Each one paints the map and opens dossiers in its own way. Let us look at each.',
        mobileBody: 'This bar switches the whole workspace between six tools. Each one paints the map and opens dossiers in its own way, and the bar stays with you inside all of them. Let us look at each.',
    },
    {
        kind: 'spotlight',
        selector: '[data-tour-tool="briefing"]',
        placement: 'right',
        eyebrow: 'Tool · one of six',
        title: 'Briefing',
        body: 'The live pulse of orbit. Upcoming launches, space news and the tracks of crewed stations as they happen. This is where you land on entry.',
    },
    {
        kind: 'spotlight',
        selector: '[data-tour-tool="atlas"]',
        placement: 'right',
        eyebrow: 'Tool · two of six',
        title: 'Atlas',
        body: 'Every country measured. Paint one metric across the whole map, then click any country to open its full sourced dossier. Ctrl click to queue countries for a side by side comparison.',
        mobileBody: 'Every country measured. Paint one metric across the whole map, then tap any country to open its full sourced dossier. Compare countries turns the list into a picker for a side by side view.',
    },
    {
        kind: 'spotlight',
        selector: '[data-tour-tool="companies"]',
        placement: 'right',
        eyebrow: 'Tool · three of six',
        title: 'Companies',
        body: 'The commercial space ecosystem, over a thousand firms mapped by country and sector, from launch providers to satellite operators and manufacturers.',
    },
    {
        kind: 'spotlight',
        selector: '[data-tour-tool="jurisdiction"]',
        placement: 'right',
        eyebrow: 'Tool · four of six',
        title: 'Jurisdiction',
        body: 'Where to base a space venture. Rank jurisdictions on ten sourced regulatory dimensions with weights you control, then model one venture from incorporation to launch in a full memo.',
    },
    {
        kind: 'spotlight',
        selector: '[data-tour-tool="tracker"]',
        placement: 'right',
        eyebrow: 'Tool · five of six',
        title: 'Tracker',
        body: 'Thousands of objects in orbit, live and to scale. Search any satellite by name or catalogue number to fly to it and draw its ground track.',
    },
    {
        kind: 'spotlight',
        selector: '[data-tour-tool="eo"]',
        placement: 'right',
        eyebrow: 'Tool · six of six',
        title: 'Earth observation',
        body: 'The planet as the satellites see it. NASA imagery by the day, from true colour to active fires, with fire detection analysis you can export.',
    },
    {
        kind: 'spotlight',
        /* The map canvas itself, not the <main> landmark around it.
         *
         * `#ws-main` is `display: contents` (globals.css) so the full bleed
         * map can resolve against `.ws`, and an element that generates no
         * box measures 0 by 0: this step lit a 20px square in the top left
         * corner on every screen, desktop included, instead of the globe it
         * is describing. Either wrapper matches, so the step is correct in
         * both views; if neither is mounted the tour falls back to a plain
         * dim, which is the honest result for a map that is not there. */
        selector: '.ws-globe, .ws-flat',
        placement: 'center',
        eyebrow: 'The canvas',
        title: 'The globe is yours to explore',
        body: 'Drag to spin, scroll to zoom. Click any country to open its dossier on the right. Prefer a flat map for street level detail? Switch the view in settings.',
        mobileBody: 'Drag to spin, pinch to zoom. Tap any country to open its dossier as a sheet you can pull up to full height. Prefer a flat map for street level detail? Switch the view in settings.',
    },
    {
        kind: 'spotlight',
        selector: '.ws-gear',
        placement: 'below-left',
        eyebrow: 'Settings',
        title: 'Make it yours',
        body: 'Switch between light and dark, flip from the 3D globe to a 2D map, and toggle the star field, the day and night line and the globe rotation.',
    },
    {
        kind: 'spotlight',
        selector: '.ws-help',
        placement: 'below-left',
        eyebrow: 'Trust and help',
        title: 'Always one click away',
        body: 'This tour lives behind the help button, so you can replay it anytime. And every number across the platform carries its primary source, with a public methodology and an open source registry.',
    },
    {
        kind: 'final',
        placement: 'center',
        eyebrow: 'Start here',
        title: 'Where would you like to begin?',
    },
];

const QUICK_START: { label: string; tool: ToolId }[] = [
    { label: 'Explore countries', tool: 'atlas' },
    { label: 'Find companies', tool: 'companies' },
    { label: 'Monitor space activity', tool: 'briefing' },
];

const LAST = STEPS.length - 1;

/* Hydration latch · render only after the client knows the persisted seen
 * flag, so a returning visitor never sees a flash of the tour. */
const noop = () => () => {};
const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

interface Rect { top: number; left: number; width: number; height: number; }

export default function GuidedTour() {
    const { seenOnboarding, markOnboardingSeen, onboardingOpen, setOnboardingOpen, setActiveTool } = useWorkspace();
    const hydrated = useHydrated();
    const phone = useCompactShell();
    /* Inside someone else's page the tour has nobody to talk to · see
     * lib/embed. The latch above already guarantees this is read on the
     * client, where the query string exists. */
    const visible = hydrated && !isEmbedded() && (onboardingOpen || !seenOnboarding);

    const [index, setIndex] = useState(0);
    /* `hole` is the lit element; `anchor` is the window that contains it
     * (closest .ws-fw) or the element itself · the callout is placed clear
     * of the whole window, never just the inner control. */
    const [box, setBox] = useState<{ hole: Rect; anchor: Rect } | null>(null);
    const isReopen = seenOnboarding;
    const step = STEPS[index];

    const close = useCallback(() => {
        if (isReopen) setOnboardingOpen(false);
        markOnboardingSeen();
    }, [isReopen, setOnboardingOpen, markOnboardingSeen]);

    /* Focus stays in the tour, and returns to whatever opened it on
     * close · the half most often left out. */
    const trapRef = useFocusTrap<HTMLDivElement>(true, close);

    const openTool = useCallback((t: ToolId) => {
        setActiveTool(t);
        close();
    }, [setActiveTool, close]);

    const goNext = useCallback(() => setIndex(i => Math.min(i + 1, LAST)), []);
    const goPrev = useCallback(() => setIndex(i => Math.max(i - 1, 0)), []);
    const goTo = useCallback((i: number) => setIndex(i), []);

    /* Reset to the first step every time the tour opens. */
    // eslint-disable-next-line react-hooks/set-state-in-effect
    useEffect(() => { if (visible) setIndex(0); }, [visible]);

    /* Publish "a tour is running" on the document element.
     *
     * The consent banner renders in the root layout, outside the workspace
     * provider, so it cannot read this component's state. On a phone the two
     * met head on: the banner is fixed to the bottom at z 1100 and the tour
     * dims the screen at z 1000, so the banner sat lit on top of a modal
     * that declares aria-modal, over the tour's own buttons. Two prompts at
     * once, one of them a legal notice, and the interactive element outside
     * the modal that a screen reader is told does not exist.
     *
     * So the tour goes first and the banner waits its turn. Nothing is lost
     * by the wait: analytics does not run until a choice is made either way,
     * and the choice is still the first thing asked once the tour is done.
     * An attribute plus an event rather than shared state, because the two
     * live in different trees. */
    useEffect(() => {
        const root = document.documentElement;
        if (visible) root.setAttribute('data-tour', 'open');
        else root.removeAttribute('data-tour');
        try {
            window.dispatchEvent(new CustomEvent('ais-tour-change', { detail: visible }));
        } catch { /* never let the handshake break the tour */ }
        return () => {
            root.removeAttribute('data-tour');
            try {
                window.dispatchEvent(new CustomEvent('ais-tour-change', { detail: false }));
            } catch { /* ignore */ }
        };
    }, [visible]);

    /* Track the current step's target LIVE with rAF · the spotlight frame
     * then matches the element exactly through entrance animations, drags
     * and resizes (the earlier single-shot measure could fire mid-animation
     * and leave the frame offset). setBox runs only when the rounded rect
     * actually changes, so it settles to one render once the layout is
     * still. Centre-only steps (no selector) clear the box. */
    useEffect(() => {
        if (!visible) return;
        let raf = 0;
        let prev = '';
        const r2 = (r: DOMRect): Rect => ({ top: r.top, left: r.left, width: r.width, height: r.height });
        const tick = () => {
            const el = step.selector ? document.querySelector(step.selector) : null;
            if (!el) {
                if (prev !== 'null') { prev = 'null'; setBox(null); }
            } else {
                const hole = el.getBoundingClientRect();
                const anchorEl = el.closest('.ws-fw') ?? el;
                const anchor = anchorEl.getBoundingClientRect();
                const key = [hole.top, hole.left, hole.width, hole.height, anchor.top, anchor.left, anchor.width, anchor.height]
                    .map(n => Math.round(n)).join(',');
                if (key !== prev) { prev = key; setBox({ hole: r2(hole), anchor: r2(anchor) }); }
            }
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [visible, index, step.selector]);

    /* Esc closes; arrows step (capture + stop so the globe camera never
     * sees them). */
    useEffect(() => {
        if (!visible) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') { e.stopPropagation(); close(); }
            else if (e.key === 'ArrowRight') { e.stopPropagation(); if (index < LAST) goNext(); }
            else if (e.key === 'ArrowLeft') { e.stopPropagation(); if (index > 0) goPrev(); }
        };
        document.addEventListener('keydown', onKey, true);
        return () => document.removeEventListener('keydown', onKey, true);
    }, [visible, index, close, goNext, goPrev]);

    if (!visible) return null;

    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));
    /* The app sets html { zoom: 0.9 }. getBoundingClientRect / innerWidth
     * report screen px, but any px we assign to a style inside the zoomed
     * page is multiplied by 0.9 when rendered — a double zoom that left the
     * spotlight offset. All MATH below is in screen px; z() converts a screen
     * px value to the css px that, once re-zoomed, lands on it exactly. */
    const zoom = (typeof document !== 'undefined' ? parseFloat(getComputedStyle(document.documentElement).zoom) : 1) || 1;
    const z = (v: number) => v / zoom;
    const PAD = 10;
    const holeStyle = box ? {
        top: z(box.hole.top - PAD),
        left: z(box.hole.left - PAD),
        width: z(box.hole.width + PAD * 2),
        height: z(box.hole.height + PAD * 2),
    } : null;

    /* Placement · beside the WINDOW when there is room, otherwise dock the
     * callout to the bottom centre (narrow screens / a wide or low panel)
     * so it never overlaps the lit spot. The caret only shows when beside. */
    const VW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const VH = typeof window !== 'undefined' ? window.innerHeight : 800;
    /* The callout's width, as the stylesheet will actually paint it.
     *
     * This was a flat 340. The stylesheet caps the card at the viewport
     * minus a gutter, but the placement below writes an inline width from
     * this constant and an inline width beats a stylesheet, so on a 320px
     * screen the card was laid out 340px wide and the two topbar steps
     * ended up 36px off the left edge. Deriving it from the viewport keeps
     * the arithmetic and the paint describing the same box. */
    const CARD_W = Math.min(340, VW - 20), GAP = 18, CARD_H_EST = 200;
    let mode: 'center' | 'right' | 'below' | 'dock' = 'center';
    let calloutStyle: React.CSSProperties | undefined;
    let caret: { side: 'left' | 'up'; offset: number } | null = null;

    if (step.placement === 'center' || !box) {
        mode = 'center';
    } else if (step.placement === 'right') {
        if (box.anchor.left + box.anchor.width + GAP + CARD_W <= VW - 16) {
            mode = 'right';
            const top = clamp(box.hole.top - 4, 16, VH - 260);
            calloutStyle = { top: z(top), left: z(box.anchor.left + box.anchor.width + GAP), width: z(CARD_W) };
            caret = { side: 'left', offset: z(clamp(box.hole.top + box.hole.height / 2 - top, 18, 210)) };
        } else { mode = 'dock'; }
    } else { // below-left (topbar controls)
        if (box.anchor.top + box.anchor.height + GAP + CARD_H_EST <= VH - 16) {
            mode = 'below';
            calloutStyle = {
                top: z(box.anchor.top + box.anchor.height + GAP),
                right: z(clamp(VW - box.anchor.left - box.anchor.width, 16, VW - CARD_W - 16)),
                width: z(CARD_W),
            };
            caret = { side: 'up', offset: 22 };
        } else { mode = 'dock'; }
    }
    const centered = mode === 'center';
    const docked = mode === 'dock';
    /* Which edge the docked callout goes to.
     *
     * It used to be the bottom, always, which was right when "docked" only
     * happened to a narrow desktop window. On a phone the six tools ARE the
     * bottom of the screen, so a callout parked there covered the very
     * control it was pointing at, for seven of the eleven steps. It goes to
     * whichever half the lit element is not in. */
    const dockTop = docked && !!box && (box.hole.top + box.hole.height / 2) > VH / 2;

    /* Portal to <body> · escapes the .ws stacking / overflow / any
     * transformed ancestor so position:fixed resolves against the viewport
     * and the spotlight coordinates (from getBoundingClientRect, viewport
     * space) line up exactly. */
    return createPortal(
        /* `aria-modal="true"` tells a screen reader that everything behind
           this is inert. It does nothing to the tab order, so without a
           trap that statement was false: Tab walked straight out of the
           tour and into the workspace the reader was being told did not
           exist. This is the first thing a new visitor meets. The hook has
           been in the repo the whole time · it was used by the onboarding
           modal the tour replaced, and did not come across with it. */
        <div ref={trapRef} className="gt-layer" role="dialog" aria-modal="true" aria-labelledby="gt-title" aria-describedby="gt-body">
            {/* aria-hidden, because it is a click-catcher, not a control ·
                it is tabIndex={-1} and duplicated the reachable Skip button
                below, so the accessibility tree advertised two skips and
                one of them could not be reached. */}
            <button type="button" className="gt-catch" aria-hidden tabIndex={-1} onClick={close} />

            {holeStyle
                ? <div className="gt-hole" style={holeStyle} aria-hidden />
                : <div className="gt-scrim" aria-hidden />}

            <div
                className={`gt-callout${centered ? ' gt-callout-center' : ''}${docked ? ' gt-callout-dock' : ''}${dockTop ? ' gt-callout-dock-top' : ''}`}
                data-kind={step.kind}
                style={calloutStyle}
            >
                {caret && (
                    <span
                        className={`gt-caret gt-caret-${caret.side}`}
                        style={caret.side === 'left' ? { top: caret.offset - 9 } : { right: caret.offset - 9 }}
                        aria-hidden
                    />
                )}

                {step.eyebrow && <p className="gt-eyebrow">{step.eyebrow}</p>}
                <h2 id="gt-title" className="gt-title" data-kind={step.kind}>{step.title}</h2>
                {(phone && step.mobileBody ? step.mobileBody : step.body) && (
                    <p id="gt-body" className="gt-body">
                        {phone && step.mobileBody ? step.mobileBody : step.body}
                    </p>
                )}

                {step.kind === 'final' && (
                    <div className="gt-quickstart">
                        {QUICK_START.map(q => (
                            <button key={q.tool} type="button" className="gt-qchip" onClick={() => openTool(q.tool)}>
                                {q.label}
                            </button>
                        ))}
                    </div>
                )}

                <div className="gt-foot">
                    <div className="gt-dots" role="tablist" aria-label="Tour steps">
                        {STEPS.map((s, i) => (
                            <button
                                key={i}
                                type="button"
                                role="tab"
                                className="gt-dot"
                                data-active={i === index || undefined}
                                data-done={i < index || undefined}
                                aria-label={`Step ${i + 1} · ${s.title}`}
                                aria-selected={i === index ? 'true' : 'false'}
                                onClick={() => goTo(i)}
                            />
                        ))}
                    </div>
                    <div className="gt-actions">
                        <button type="button" className="gt-skip" onClick={close}>
                            {step.kind === 'final' ? 'Just explore' : 'Skip'}
                        </button>
                        {index > 0 && (
                            <button type="button" className="gt-prev" onClick={goPrev}>Back</button>
                        )}
                        {index < LAST && (
                            <button type="button" className="gt-next" onClick={goNext}>
                                {index === 0 ? 'Start tour' : 'Next'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>,
        document.body,
    );
}
