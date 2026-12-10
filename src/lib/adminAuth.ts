import { NextResponse } from 'next/server';
import { getAdminAuth } from './firebaseAdmin';

/**
 * Server-side admin authorization for /api/admin/* routes.
 *
 * The client must send a Firebase ID token in the `Authorization: Bearer <token>`
 * header (see `adminFetch` in `lib/adminClient.ts`). This module verifies the token
 * with the Firebase Admin SDK and checks the email against an allowlist.
 *
 * Allowlist source (first non-empty wins):
 *   ADMIN_EMAILS              — server-only, comma-separated (recommended)
 *   NEXT_PUBLIC_ADMIN_EMAIL   — fallback, comma-separated
 *
 * Fails closed: if the allowlist is empty, every request is rejected.
 *
 * Admin is defined in THREE places — keep them in sync (see docs/ops-firebase.md):
 * here (env), src/components/AuthProvider.tsx (NEXT_PUBLIC_ADMIN_EMAIL, client UI
 * gating only), and the hardcoded isAdmin() lists in firestore.rules + storage.rules.
 */

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || process.env.NEXT_PUBLIC_ADMIN_EMAIL || '')
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean);

/**
 * Discriminated result: on failure `response` is always a ready-to-return
 * error; on success `email` holds the verified admin address.
 */
export type AdminCheck =
    | { ok: true; email: string }
    | { ok: false; response: NextResponse };

/**
 * Verify the incoming request comes from an authenticated admin.
 * On failure returns `{ ok: false, response }` — return that response directly.
 */
export async function requireAdmin(req: Request): Promise<AdminCheck> {
    if (ADMIN_EMAILS.length === 0) {
        return {
            ok: false,
            response: NextResponse.json(
                { error: 'Admin allowlist not configured on the server.' },
                { status: 503 }
            ),
        };
    }

    const header = req.headers.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
        return {
            ok: false,
            response: NextResponse.json({ error: 'Unauthorized: missing credentials.' }, { status: 401 }),
        };
    }

    try {
        const decoded = await getAdminAuth().verifyIdToken(token);
        const email = (decoded.email || '').toLowerCase();
        if (!email || !ADMIN_EMAILS.includes(email)) {
            return {
                ok: false,
                response: NextResponse.json({ error: 'Forbidden: admin access required.' }, { status: 403 }),
            };
        }
        return { ok: true, email };
    } catch {
        return {
            ok: false,
            response: NextResponse.json({ error: 'Unauthorized: invalid or expired token.' }, { status: 401 }),
        };
    }
}
