'use client';

import { Suspense, useEffect, useState } from 'react';
import Script from 'next/script';
import { usePathname, useSearchParams } from 'next/navigation';
import { readConsent, type ConsentValue } from '@/components/ConsentBanner';

/**
 * Google Analytics 4, gated by consent.
 *
 * gtag.js loads only when ALL of these hold:
 *   (a) NEXT_PUBLIC_GA_MEASUREMENT_ID is set,
 *   (b) the build is production (dev never fires · dev/prod separation),
 *   (c) the visitor accepted analytics (`ais-consent` === 'granted').
 *
 * Consent can arrive after mount (the banner choice) · we listen for
 * the `ais-consent-change` CustomEvent and load GA then. Consent Mode
 * starts denied and is updated to granted before config. Page views
 * are sent manually on every route change (send_page_view: false),
 * which is what makes SPA navigation visible to GA.
 */

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
const GA_ENABLED = Boolean(GA_ID) && process.env.NODE_ENV === 'production';

/**
 * Queue a gtag command. Pushes the Arguments object onto dataLayer
 * exactly like the stock snippet, so commands issued before gtag.js
 * finishes loading are replayed once it arrives. Never throws.
 */
function gtagSafe(..._args: unknown[]) {
    try {
        const w = window as unknown as { dataLayer?: unknown[] };
        w.dataLayer = w.dataLayer || [];
        // eslint-disable-next-line prefer-rest-params
        w.dataLayer.push(arguments);
    } catch { /* telemetry must never break the page */ }
}

/**
 * Track a custom event in GA4. Safe to call from anywhere on the
 * client · it is a silent no-op unless GA is enabled for this build
 * and the visitor granted consent. Never throws.
 */
export function trackGAEvent(name: string, params?: Record<string, string | number | boolean>) {
    try {
        if (!GA_ENABLED || typeof window === 'undefined') return;
        if (readConsent() !== 'granted') return;
        gtagSafe('event', name, params ?? {});
    } catch { /* never throw */ }
}

/**
 * Sends a page_view on every route change. usePathname and
 * useSearchParams require a Suspense boundary (CSR bailout rule) ·
 * the parent wraps this component accordingly. Only mounted once GA
 * is loading, so every push is already consented.
 */
function RouteChangeTracker() {
    const pathname = usePathname();
    const searchParams = useSearchParams();

    useEffect(() => {
        if (!pathname) return;
        const query = searchParams?.toString();
        gtagSafe('event', 'page_view', {
            page_path: query ? `${pathname}?${query}` : pathname,
            page_location: window.location.href,
            page_title: document.title,
        });
    }, [pathname, searchParams]);

    return null;
}

export default function GoogleAnalytics() {
    const [consented, setConsented] = useState(false);

    useEffect(() => {
        if (!GA_ENABLED) return;
        if (readConsent() === 'granted') {
            setConsented(true);
            return;
        }
        const onChange = (e: Event) => {
            const value = (e as CustomEvent<ConsentValue>).detail;
            if (value === 'granted') setConsented(true);
        };
        window.addEventListener('ais-consent-change', onChange);
        return () => window.removeEventListener('ais-consent-change', onChange);
    }, []);

    /* Withdrawal. The listener above only ever handled 'granted',
     * so once gtag.js had loaded there was no path back: revoking consent
     * changed a localStorage key and nothing else, and the tag kept running
     * for the rest of the session. Unmounting the Script tags does NOT unload
     * gtag.js, so the honest move is to tell Consent Mode to stop storing,
     * which is the switch Google itself defines for exactly this. The
     * already-set cookies are cleared by setConsent in ConsentBanner. */
    useEffect(() => {
        if (!GA_ENABLED) return;
        const onRevoke = (e: Event) => {
            const value = (e as CustomEvent<ConsentValue>).detail;
            if (value !== 'denied') return;
            gtagSafe('consent', 'update', { analytics_storage: 'denied' });
            setConsented(false);
        };
        window.addEventListener('ais-consent-change', onRevoke);
        return () => window.removeEventListener('ais-consent-change', onRevoke);
    }, []);

    if (!GA_ENABLED || !consented) return null;

    return (
        <>
            <Script
                src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
                strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
                {`
                    window.dataLayer = window.dataLayer || [];
                    function gtag(){dataLayer.push(arguments);}
                    gtag('js', new Date());
                    gtag('consent', 'default', { analytics_storage: 'denied' });
                    gtag('consent', 'update', { analytics_storage: 'granted' });
                    gtag('config', '${GA_ID}', { send_page_view: false });
                `}
            </Script>
            <Suspense fallback={null}>
                <RouteChangeTracker />
            </Suspense>
        </>
    );
}
