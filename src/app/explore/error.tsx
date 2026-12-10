'use client';

import { useEffect } from 'react';
import Link from 'next/link';

/**
 * Workspace error boundary. Catches anything thrown inside /explore · most
 * importantly a WebGL context failure from the globe, which would otherwise
 * unmount the whole tree. The root boundary renders on an ivory page; that
 * is jarring after a dark-mode session and can flash a bright screen at the
 * user. This boundary is dark by construction so a crash never dumps the
 * user onto a bright error page, and it reads cleanly in both themes.
 */
export default function WorkspaceError({
    error, reset,
}: { error: Error & { digest?: string }; reset: () => void }) {
    useEffect(() => {
        console.error('[ALL IN SPACE · workspace]', error);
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
                textTransform: 'uppercase', color: '#7E789B', marginBottom: 18,
            }}>Workspace error</p>
            <h1 style={{
                fontFamily: 'var(--font-newsreader), Georgia, serif',
                fontWeight: 500, fontSize: 'clamp(28px, 4vw, 44px)',
                margin: 0, marginBottom: 12, color: '#F1ECFF',
            }}>The workspace lost its footing.</h1>
            <p style={{
                fontSize: 14, color: '#ADA8C4', maxWidth: 520,
                lineHeight: 1.55, marginBottom: 24,
            }}>
                Something tripped while the map was loading. Try again, and if it keeps happening copy the reference below and let us know.
            </p>
            {error.digest && (
                <p style={{
                    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                    fontSize: 11, color: '#7E789B', marginBottom: 28,
                }}>Reference: {error.digest}</p>
            )}
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button onClick={reset} style={{
                    padding: '10px 18px', borderRadius: 999,
                    background: '#9D7FFF', color: '#14152A', border: 0,
                    fontSize: 12, fontWeight: 600, letterSpacing: '0.04em',
                    cursor: 'pointer',
                }}>Try again</button>
                {/* This said "Back to start" and pointed at `/`, which is a 308 to
                    `/explore` · the route that just threw. The only real escape
                    was the reset button beside it. Sources is a real page that
                    does not mount the workspace. */}
                <Link href="/sources" style={{
                    display: 'inline-flex', alignItems: 'center', gap: 8,
                    padding: '10px 18px', borderRadius: 999,
                    background: 'rgba(255,255,255,0.06)', color: '#EAE6F5',
                    border: '1px solid rgba(255,255,255,0.14)',
                    fontSize: 12, fontWeight: 600, letterSpacing: '0.04em',
                    textDecoration: 'none',
                }}>Go to Sources</Link>
            </div>
        </main>
    );
}
