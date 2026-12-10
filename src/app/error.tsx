'use client';

import { useEffect } from 'react';
import Link from 'next/link';

/**
 * Root error boundary. Catches anything thrown by a route segment under /
 * (except /explore, which has its own boundary if added). Logs to console
 * so the user can grab the stack if they need to report it.
 */
export default function GlobalError({
    error, reset,
}: { error: Error & { digest?: string }; reset: () => void }) {
    useEffect(() => {
        console.error('[ALL IN SPACE]', error);
    }, [error]);

    return (
        <main style={{
            minHeight: '100dvh',
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            padding: '0 24px',
            background: '#0A0B14', color: '#EAE6F5',
            textAlign: 'center',
            fontFamily: 'var(--font-inter), -apple-system, system-ui, sans-serif',
        }}>
            <p style={{
                fontSize: 11, fontWeight: 700, letterSpacing: '0.18em',
                textTransform: 'uppercase', color: '#948EAE', marginBottom: 18,
            }}>Unexpected error</p>
            <h1 style={{
                fontFamily: 'var(--font-newsreader), Georgia, serif',
                fontWeight: 500, fontSize: 'clamp(28px, 4vw, 44px)',
                margin: 0, marginBottom: 12, color: '#F1ECFF',
            }}>Something tripped the wire.</h1>
            <p style={{
                fontSize: 14, color: '#ADA8C4', maxWidth: 520,
                lineHeight: 1.55, marginBottom: 24,
            }}>
                The page hit an error and could not finish loading. Try again, and if it keeps happening copy the reference below and let us know.
            </p>
            {error.digest && (
                <p style={{
                    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                    fontSize: 11, color: '#948EAE', marginBottom: 28,
                }}>Reference: {error.digest}</p>
            )}
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button onClick={reset} style={{
                    padding: '10px 18px', borderRadius: 999,
                    background: '#9D7FFF', color: '#0A0B14', border: 0,
                    fontSize: 12, fontWeight: 600, letterSpacing: '0.04em',
                    cursor: 'pointer',
                }}>Try again</button>
                <Link href="/explore" style={{
                    display: 'inline-flex', alignItems: 'center', gap: 8,
                    padding: '10px 18px', borderRadius: 999,
                    background: '#181936', color: '#EAE6F5',
                    border: '1px solid rgba(255,255,255,0.14)',
                    fontSize: 12, fontWeight: 600, letterSpacing: '0.04em',
                    textDecoration: 'none',
                }}>Open the workspace</Link>
            </div>
        </main>
    );
}
