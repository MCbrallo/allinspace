'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { isEmbedded } from '@/lib/embed';
import styles from './ConsentBanner.module.css';

/**
 * Consent banner . Shown once, fixed at the bottom of the
 * viewport, until the visitor makes a choice. The choice persists in
 * localStorage under `ais-consent` ('granted' | 'denied') and is
 * broadcast as a `ais-consent-change` CustomEvent so GoogleAnalytics
 * can start (or keep refusing to start) without a reload.
 *
 * Renders in the root layout, outside the .ws scope · its few colour
 * tokens are declared locally in the CSS module.
 */

const CONSENT_KEY = 'ais-consent';

export type ConsentValue = 'granted' | 'denied';

/** Read the stored consent choice · null when the visitor has not chosen yet. */
export function readConsent(): ConsentValue | null {
    try {
        const v = window.localStorage.getItem(CONSENT_KEY);
        return v === 'granted' || v === 'denied' ? v : null;
    } catch {
        return null;
    }
}

/**
 * Record a consent choice and broadcast it. THE single writer.
 *
 * the only way to set this key was the banner, which appears
 * once and never again, and the only instruction the product gave for
 * changing your mind was on the cookies page: delete the `ais-consent` key
 * from browser storage by hand. Consent you cannot withdraw through the
 * interface is not consent in any sense the GDPR recognises, so the settings
 * panel now calls this too, and withdrawal actively clears the analytics
 * cookies rather than merely stopping new ones.
 */
export function setConsent(value: ConsentValue): void {
    try {
        window.localStorage.setItem(CONSENT_KEY, value);
    } catch { /* private mode · the choice still applies for this session */ }
    if (value === 'denied') clearAnalyticsCookies();
    try {
        window.dispatchEvent(new CustomEvent<ConsentValue>('ais-consent-change', { detail: value }));
    } catch { /* never let telemetry plumbing break the page */ }
}

/**
 * Delete the cookies gtag.js already set.
 *
 * Withdrawing consent has to remove what was stored under the old choice, not
 * just stop writing new things. GA4 sets `_ga` and one `_ga_<STREAM>` per
 * property, on the registrable domain, so each is expired against both the
 * exact host and the dot-prefixed parent.
 */
function clearAnalyticsCookies(): void {
    try {
        const names = document.cookie
            .split(';')
            .map(c => c.split('=')[0].trim())
            .filter(n => n === '_ga' || n.startsWith('_ga_') || n === '_gid' || n.startsWith('_gat'));
        const host = window.location.hostname;
        const parent = host.split('.').slice(-2).join('.');
        for (const n of new Set(names)) {
            for (const d of new Set([host, `.${host}`, parent, `.${parent}`])) {
                document.cookie = `${n}=; Max-Age=0; path=/; domain=${d}`;
            }
            document.cookie = `${n}=; Max-Age=0; path=/`;
        }
    } catch { /* cookie access can throw in hardened contexts */ }
}

/**
 * Is the first-run tour on screen?
 *
 * The tour holds the floor. Both it and this banner are fixed to the bottom
 * of a phone screen and both want to be the one thing you answer, so they
 * queue rather than stack: the banner used to sit lit on top of a dialog
 * that declares aria-modal, which is a contradiction a screen reader has no
 * way to resolve. Nothing is given away by waiting · analytics does not
 * start until a choice is recorded either way, and the tour is the shorter
 * of the two.
 *
 * The tour lives inside the workspace provider and this does not, so the
 * two talk through an attribute on the document element plus an event. Read
 * as an external store rather than mirrored into state in an effect: the
 * attribute is already there before this component's first effect runs on a
 * first visit, and the store form gets that right on the first render.
 */
const TOUR_ATTR = 'data-tour';
function subscribeTour(cb: () => void): () => void {
    window.addEventListener('ais-tour-change', cb);
    return () => window.removeEventListener('ais-tour-change', cb);
}
function useTourRunning(): boolean {
    return useSyncExternalStore(
        subscribeTour,
        () => document.documentElement.hasAttribute(TOUR_ATTR),
        () => false,
    );
}

export default function ConsentBanner() {
    const [open, setOpen] = useState(false);
    const tourRunning = useTourRunning();
    const boxRef = useRef<HTMLElement>(null);

    // Decide on the client only · localStorage does not exist on the
    // server, and gating on mount avoids a hydration mismatch.
    useEffect(() => {
        // Never ask inside someone else's page · see lib/embed. Consent stays
        // unrecorded, so GoogleAnalytics never loads and nothing is tracked.
        if (isEmbedded()) return;
        if (readConsent() === null) setOpen(true);
    }, []);


    /* Publish the banner's height so the workspace can move its own
     * bottom-centre chrome out from under it.
     *
     * Both this and the Atlas metric picker are `position: fixed; left: 50%;
     * bottom: …`, so on a first visit the banner covered the picker
     * completely: 100 percent of it, at 1500px and at 390px alike, with the
     * picker's button not clickable. Every first-time visitor met the flagship
     * map with its key and its control hidden, and the banner is a legal
     * notice, so it is the thing that must not move.
     *
     * Height is measured rather than guessed because the copy wraps to two
     * lines on a narrow screen. */
    useEffect(() => {
        const root = document.documentElement;
        const el = boxRef.current;
        if (!open || tourRunning || !el) { root.style.removeProperty('--ws-consent-h'); return; }
        const ro = new ResizeObserver(() => {
            root.style.setProperty('--ws-consent-h', `${Math.ceil(el.getBoundingClientRect().height) + 12}px`);
        });
        ro.observe(el);
        return () => { ro.disconnect(); root.style.removeProperty('--ws-consent-h'); };
    }, [open, tourRunning]);

    const choose = (value: ConsentValue) => {
        setConsent(value);
        setOpen(false);
    };

    if (!open || tourRunning) return null;

    return (
        <aside ref={boxRef} className={`${styles.banner} ws-consent-mobile-shift`} role="region" aria-label="Privacy choices">
            <p className={styles.eyebrow}>Privacy</p>
            <p className={styles.body}>
                We use one analytics cookie to understand which tools get used.
                No ads. No tracking across sites.
            </p>
            <p className={styles.links}>
                <Link href="/privacy">Privacy</Link>
                <span aria-hidden="true"> · </span>
                <Link href="/cookies">Cookies</Link>
            </p>
            <div className={styles.actions}>
                <button type="button" className={styles.accept} onClick={() => choose('granted')}>
                    Accept
                </button>
                <button type="button" className={styles.decline} onClick={() => choose('denied')}>
                    Decline
                </button>
            </div>
        </aside>
    );
}
