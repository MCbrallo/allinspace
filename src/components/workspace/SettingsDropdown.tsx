'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { useLanguage } from '@/components/LanguageProvider';
import { useFocusTrap } from '@/lib/useFocusTrap';
import { useWorkspace } from './workspaceStore';
import { readConsent, setConsent } from '@/components/ConsentBanner';
import FlagImg from '@/components/FlagImg';

/**
 * Unified workspace settings dropdown · a single gear button that opens
 * a panel containing Display (3D/2D + Stars), Language and Account.
 * Consolidates what used to be four separate top-bar controls into one
 * less-noisy affordance.
 */
export default function SettingsDropdown() {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    // Close on outside click + Esc.
    useEffect(() => {
        if (!open) return;
        const onClick = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onClick);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onClick);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    return (
        <div className="ws-settings" ref={ref}>
            <GearButton open={open} onToggle={() => setOpen(o => !o)} />
            {open && <SettingsPanel onClose={() => setOpen(false)} />}
        </div>
    );
}

/* ── Trigger ───────────────────────────────────────────────────── */

function GearButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
    return (
        <button
            className="ws-gear"
            data-on={open}
            onClick={onToggle}
            aria-label="Open settings"
            aria-expanded={open}
            title="Settings"
        >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
                aria-hidden>
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
        </button>
    );
}

/* ── Panel ─────────────────────────────────────────────────────── */

function SettingsPanel({ onClose }: { onClose: () => void }) {
    const trapRef = useFocusTrap<HTMLDivElement>(true, onClose);
    return (
        <div
            ref={trapRef}
            className="ws-settings-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Settings"
            tabIndex={-1}
        >
            <DisplaySection />
            <PrivacySection />
            <AccountSection onClose={onClose} />
            <FootLinks onClose={onClose} />
        </div>
    );
}

/* ── Foot links: quiet row to the public pages ──────────── */

function FootLinks({ onClose }: { onClose: () => void }) {
    // Methodology joins this row once /methodology stops being a redirect stub.
    return (
        <div className="ws-settings-foot">
            <Link href="/sources" onClick={onClose}>Sources</Link>
            <span aria-hidden>·</span>
            <Link href="/privacy" onClick={onClose}>Privacy</Link>
            <span aria-hidden>·</span>
            <Link href="/terms" onClick={onClose}>Terms</Link>
        </div>
    );
}

/* ── Display: theme, view, style, atmosphere, rotation ────────────
 * Single condensed section · the previous "Behaviour" group only held
 * the rotation toggle, so it lives here next to the other globe
 * preferences. All sub-labels removed for vertical compactness. */

function DisplaySection() {
    const {
        flat, setFlat, starfield, setStarfield, dayNight, setDayNight,
        theme, setTheme, autoRotate, setAutoRotate,
    } = useWorkspace();
    return (
        <section className="ws-settings-sec">
            <h3 className="ws-settings-h">Display</h3>

            <div className="ws-settings-row">
                <span className="ws-settings-l">Theme</span>
                <div className="ws-segmented ws-segmented-theme" role="group" aria-label="Theme">
                    <button
                        type="button" className="ws-seg" data-on={theme === 'light'}
                        onClick={() => setTheme('light')}
                        title="Light theme"
                    >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <circle cx="12" cy="12" r="4" />
                            <path d="M12 2v2M12 20v2M4 12H2M22 12h-2M19.07 4.93l-1.42 1.42M6.34 17.66l-1.41 1.41M19.07 19.07l-1.42-1.42M6.34 6.34L4.93 4.93" />
                        </svg>
                        Light
                    </button>
                    <button
                        type="button" className="ws-seg" data-on={theme === 'dark'}
                        onClick={() => setTheme('dark')}
                        title="Dark theme"
                    >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                        </svg>
                        Dark
                    </button>
                    <span className="ws-seg-thumb" data-on={theme === 'dark' ? 'right' : 'left'} aria-hidden />
                </div>
            </div>

            <div className="ws-settings-row">
                <span className="ws-settings-l">Map</span>
                <div className="ws-segmented" role="group" aria-label="Map view">
                    <button
                        type="button" className="ws-seg" data-on={!flat}
                        onClick={() => setFlat(false)}
                    >3D</button>
                    <button
                        type="button" className="ws-seg" data-on={flat}
                        onClick={() => setFlat(true)}
                    >2D</button>
                    <span className="ws-seg-thumb" data-on={flat ? 'right' : 'left'} aria-hidden />
                </div>
            </div>

            <div className="ws-settings-row">
                <span className="ws-settings-l">Star background</span>
                <ToggleSwitch on={starfield} onChange={setStarfield}
                    label="Toggle star background" />
            </div>

            <div className="ws-settings-row">
                <span className="ws-settings-l">Solar terminator</span>
                <ToggleSwitch on={dayNight} onChange={setDayNight}
                    label="Toggle solar terminator" />
            </div>

            <div className="ws-settings-row">
                <span className="ws-settings-l">Earth rotation</span>
                <ToggleSwitch on={autoRotate} onChange={setAutoRotate}
                    label="Toggle Earth rotation" />
            </div>
        </section>
    );
}

function ToggleSwitch({ on, onChange, label }: {
    on: boolean; onChange: (v: boolean) => void; label: string;
}) {
    return (
        <button
            type="button" className="ws-switch" data-on={on}
            onClick={() => onChange(!on)}
            aria-pressed={on} aria-label={label}
        >
            <span className="ws-switch-thumb" />
        </button>
    );
}

/* ── Privacy: the analytics choice, withdrawable ─────────────────
 *
 * The consent banner appears once and never again, and
 * before this the only instruction the product gave for changing your mind
 * was on the cookies page: delete the `ais-consent` key from browser storage
 * by hand. Consent that cannot be withdrawn through the interface is not
 * consent, so the choice lives here, next to every other preference, and
 * turning it off both tells Consent Mode to stop storing and deletes the
 * cookies gtag.js already set. */
/* The consent choice lives in localStorage, which is an external store, so
 * read it with the hook built for external stores rather than copying it into
 * state on mount. Reading in an effect would render once with the wrong answer
 * and flip, which on a switch means a visible flicker of the wrong position. */
const consentStore = {
    subscribe(cb: () => void) {
        window.addEventListener('ais-consent-change', cb);
        window.addEventListener('storage', cb);   /* another tab changed it */
        return () => {
            window.removeEventListener('ais-consent-change', cb);
            window.removeEventListener('storage', cb);
        };
    },
    get: () => readConsent() === 'granted',
    /* On the server, and on the first client paint before hydration, nothing
     * is loaded and nothing is tracked, so off is the honest default. */
    server: () => false,
};

function PrivacySection() {
    const granted = useSyncExternalStore(
        consentStore.subscribe, consentStore.get, consentStore.server,
    );

    return (
        <section className="ws-settings-sec">
            <h3 className="ws-settings-h">Privacy</h3>
            <div className="ws-settings-row">
                <span className="ws-settings-l">Usage analytics</span>
                <ToggleSwitch
                    on={granted}
                    onChange={v => setConsent(v ? 'granted' : 'denied')}
                    label="Toggle usage analytics"
                />
            </div>
            <p className="ws-settings-note">
                One Google Analytics cookie, only while this is on. Turning it off stops
                the tracking and deletes the cookies already set. See the{' '}
                <a href="/cookies" target="_blank" rel="noopener noreferrer">cookies page</a>.
            </p>
        </section>
    );
}

/* ── Language ──────────────────────────────────────────────────────
   The picker that used to sit here offered four languages and changed
   one string.

   `t()` is called in exactly two places in the whole workspace: the brand
   descriptor in explore/page.tsx and the sign-in label below. Everything
   else · every tool, every dossier, every legend, every empty state · is
   written in English in the JSX. So choosing "Español" produced an
   English workspace with a Spanish subtitle, which is worse than offering
   nothing, because it makes a promise the product cannot keep and the
   reader has no way to know that before clicking.

   Removed rather than fixed, because fixing it is a project: several
   hundred strings across dozens of components, plus a decision on what is
   NOT translated (NASA layer names, mission names, publisher names). The
   machinery all stays · `lib/translations.ts` with its 228 keys,
   `useLanguage`, the DeepL-backed `T` component, `translationService` ·
   so the work resumes from where it stopped rather than from nothing.
   This deletes a control, not a capability. */

/* ── Account: avatar+menu, or sign-in CTA ──────────────────────── */

function AccountSection({ onClose }: { onClose: () => void }) {
    const { user, loading, isAdmin, firestoreProfile, authError, signInWithGoogle, signOut } = useAuth();
    const { t } = useLanguage();
    const [signingIn, setSigningIn] = useState(false);

    if (loading) {
        return (
            <section className="ws-settings-sec">
                <h3 className="ws-settings-h">Account</h3>
                <div className="ws-settings-loading">Loading…</div>
            </section>
        );
    }

    if (!user) {
        return (
            <section className="ws-settings-sec">
                <h3 className="ws-settings-h">Account</h3>
                <button
                    type="button" className="ws-signin"
                    disabled={signingIn}
                    style={signingIn ? { opacity: 0.6, cursor: 'default' } : undefined}
                    onClick={async () => {
                        // Keep the menu open until the popup resolves · a blocked
                        // popup must surface its error line right here.
                        if (signingIn) return;
                        setSigningIn(true);
                        const ok = await signInWithGoogle();
                        setSigningIn(false);
                        if (ok) onClose();
                    }}
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                    </svg>
                    <span>{signingIn ? 'Signing in…' : (t('ws.signIn') || 'Sign in')}</span>
                </button>
                {!signingIn && authError && (
                    <p style={{ margin: '6px 2px 0', fontSize: 11, lineHeight: 1.5, color: '#C2502E' }}>
                        {authError}
                    </p>
                )}
            </section>
        );
    }

    // Signed-in state
    const photo = firestoreProfile?.photoURL || user.photoURL || '';
    const name = firestoreProfile?.displayName || user.displayName || '';
    const flag = (firestoreProfile?.countryCode || '').toLowerCase();
    return (
        <section className="ws-settings-sec">
            <h3 className="ws-settings-h">Account</h3>
            <div className="ws-account-card">
                <div className="ws-account-avatar" data-admin={isAdmin || undefined}>
                    {photo
                        ? <img src={photo} alt="" referrerPolicy="no-referrer" />
                        : <span className="ws-account-initial">{(name || user.email || '?')[0].toUpperCase()}</span>}
                    {flag && (
                        <span className="ws-account-flag">
                            <FlagImg code={flag} width={40} />
                        </span>
                    )}
                </div>
                <div className="ws-account-info">
                    <p className="ws-account-name">{name || user.displayName}</p>
                    <p className="ws-account-meta" data-admin={isAdmin || undefined}>
                        {isAdmin ? 'Admin' : user.email}
                    </p>
                </div>
            </div>
            <div className="ws-account-actions">
                <a href="/profile" className="ws-account-link" onClick={onClose}>My profile</a>
                {isAdmin && (
                    <a href="/admin" className="ws-account-link" onClick={onClose}>Admin console</a>
                )}
                <button type="button" className="ws-account-link"
                    onClick={() => { signOut(); onClose(); }}>
                    Sign out
                </button>
            </div>
        </section>
    );
}
