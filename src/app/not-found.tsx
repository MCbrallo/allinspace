import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Page not found',
    robots: { index: false, follow: false },
};

/**
 * Root level 404 page. Plain, brand consistent and gets the user back to the
 * workspace in one click.
 */
export default function NotFound() {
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
            }}>404 · Not found</p>
            <h1 style={{
                fontFamily: 'var(--font-newsreader), Georgia, serif',
                fontWeight: 500, fontSize: 'clamp(28px, 4vw, 44px)',
                margin: 0, marginBottom: 12, color: '#F1ECFF',
            }}>This page is lost in orbit.</h1>
            <p style={{
                fontSize: 14, color: '#ADA8C4', maxWidth: 480,
                lineHeight: 1.55, marginBottom: 28,
            }}>The route you tried does not exist or has moved into the workspace. Head back to the globe.</p>
            <Link href="/explore" style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                padding: '10px 18px', borderRadius: 999,
                background: '#9D7FFF', color: '#0A0B14',
                fontSize: 12, fontWeight: 600, letterSpacing: '0.04em',
                textDecoration: 'none',
            }}>
                Open the workspace →
            </Link>
        </main>
    );
}
