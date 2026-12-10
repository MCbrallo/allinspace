'use client';

import { auth } from './firebase';

/**
 * Client-side fetch wrapper for /api/admin/* routes.
 *
 * Attaches the current user's Firebase ID token as a Bearer token so the
 * server (`requireAdmin` in `lib/adminAuth.ts`) can verify the caller is an
 * authenticated admin. Throws if no user is signed in.
 */
export async function adminFetch(url: string, options: RequestInit = {}): Promise<Response> {
    const user = auth.currentUser;
    if (!user) {
        throw new Error('You must be signed in as an admin to perform this action.');
    }
    const token = await user.getIdToken();
    return fetch(url, {
        ...options,
        headers: {
            ...(options.headers || {}),
            Authorization: `Bearer ${token}`,
        },
    });
}
