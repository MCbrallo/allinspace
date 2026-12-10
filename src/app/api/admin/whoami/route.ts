import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';

/**
 * GET /api/admin/whoami — Lightweight admin-status probe.
 *
 * The client calls this with its Firebase ID token to learn whether the
 * signed-in user is an admin, WITHOUT the admin allowlist (or anyone's email)
 * ever shipping in the public bundle. `requireAdmin` is the single source of
 * truth: it verifies the token and checks the server-only ADMIN_EMAILS list.
 *
 * Returns `{ admin: true }` for a verified admin; any non-admin / unauthenticated
 * caller receives the standard 401/403/503 from `requireAdmin`. No detail leaks.
 */
export async function GET(req: Request) {
    const admin = await requireAdmin(req);
    if (!admin.ok) return admin.response;
    return NextResponse.json({ admin: true });
}
