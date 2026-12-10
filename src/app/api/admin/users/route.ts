import { NextResponse } from 'next/server';
import { getAdminAuth } from '@/lib/firebaseAdmin';
import { requireAdmin } from '@/lib/adminAuth';

/**
 * GET /api/admin/users — List all Firebase Auth users.
 * Requires a verified admin Firebase ID token (see `requireAdmin`).
 */
export async function GET(req: Request) {
    const admin = await requireAdmin(req);
    if (!admin.ok) return admin.response;

    try {
        const auth = getAdminAuth();
        const listResult = await auth.listUsers(100);

        const users = listResult.users.map(u => ({
            uid: u.uid,
            email: u.email || null,
            displayName: u.displayName || null,
            photoURL: u.photoURL || null,
            disabled: u.disabled,
            emailVerified: u.emailVerified,
            creationTime: u.metadata.creationTime,
            lastSignInTime: u.metadata.lastSignInTime,
            lastRefreshTime: u.metadata.lastRefreshTime || null,
            providerData: u.providerData.map(p => ({
                providerId: p.providerId,
                email: p.email,
            })),
        }));

        return NextResponse.json({ users, total: listResult.users.length });
    } catch (error: unknown) {
        // Log SDK detail server-side only; never leak it to the client.
        console.error('Failed to list users:', error instanceof Error ? error.message : error);
        return NextResponse.json(
            { error: 'Failed to list users. Ensure Firebase Admin SDK is configured.' },
            { status: 500 }
        );
    }
}
