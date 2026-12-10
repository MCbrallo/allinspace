import type { Metadata } from 'next';

/**
 * Server wrapper for the client-only /admin page so it can carry
 * route metadata. robots.ts already disallows /admin; the
 * meta robots tag here is belt and braces.
 */
export const metadata: Metadata = {
    title: 'Admin',
    robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    return children;
}
