'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
    User,
    onAuthStateChanged,
    signInWithPopup,
    signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth, googleProvider } from '@/lib/firebase';
import { getUserProfile, upsertUserProfile, type UserProfile } from '@/lib/communityService';
import { track } from '@/lib/analytics';

// ── Types ────────────────────────────────────────────────────────────────────

interface AuthContextType {
    user: User | null;
    loading: boolean;
    isAdmin: boolean;
    firestoreProfile: UserProfile | null;
    /** One-line user-facing copy for the latest auth failure · null when clean. */
    authError: string | null;
    refreshProfile: () => Promise<void>;
    /** Resolves true on a completed sign in, false on any failure. */
    signInWithGoogle: () => Promise<boolean>;
    signOut: () => Promise<void>;
}

// ── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextType>({
    user: null,
    loading: true,
    isAdmin: false,
    firestoreProfile: null,
    authError: null,
    refreshProfile: async () => {},
    signInWithGoogle: async () => false,
    signOut: async () => {},
});

export function useAuth() {
    return useContext(AuthContext);
}

/** Map the common Firebase popup error codes to short user copy. */
function signInErrorCopy(code: string): string {
    switch (code) {
        case 'auth/popup-blocked':
            return 'Sign in was blocked by the browser · allow popups and try again';
        case 'auth/popup-closed-by-user':
        case 'auth/cancelled-popup-request':
            return 'The sign in window was closed before finishing · try again';
        case 'auth/network-request-failed':
            return 'Sign in failed · check your connection and try again';
        default:
            return 'Sign in failed · try again';
    }
}

// ── Provider ─────────────────────────────────────────────────────────────────

export default function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [firestoreProfile, setFirestoreProfile] = useState<UserProfile | null>(null);
    const [authError, setAuthError] = useState<string | null>(null);
    const [isAdmin, setIsAdmin] = useState(false);

    /**
     * Admin status comes from the server, never from the client bundle.
     * We send the user's Firebase ID token to /api/admin/whoami, which runs
     * the same `requireAdmin` check that gates every admin API. The allowlist
     * (server-only ADMIN_EMAILS) is the single source of truth — no admin
     * email ships to the browser. A non-admin / failed check leaves
     * isAdmin false, so the admin UI affordance simply never appears.
     */
    const resolveAdmin = async (firebaseUser: User | null) => {
        if (!firebaseUser) {
            setIsAdmin(false);
            return;
        }
        try {
            const token = await firebaseUser.getIdToken();
            const res = await fetch('/api/admin/whoami', {
                headers: { Authorization: `Bearer ${token}` },
            });
            setIsAdmin(res.ok);
        } catch {
            setIsAdmin(false);
        }
    };

    const loadProfile = async (firebaseUser: User) => {
        try {
            let profile = await getUserProfile(firebaseUser.uid);
            // First login: create a skeleton profile
            if (!profile) {
                try {
                    await upsertUserProfile(firebaseUser.uid, {
                        uid: firebaseUser.uid,
                        displayName: firebaseUser.displayName || '',
                        /* `email` is deliberately NOT written into the profile
                         * document. It was stored here and the
                         * Firestore read rule exposed the whole document to
                         * anyone once a user set isPublic, so an audit read a
                         * real address out of production with nothing but the
                         * public web key. Nothing in the UI needs it from
                         * Firestore either: UserPanel renders `user.email`
                         * from the Firebase Auth session, which never leaves
                         * the signed-in client. */
                        photoURL: firebaseUser.photoURL || '',
                        country: '', countryCode: '', bio: '', role: '',
                        isPublic: false,
                    });
                    profile = await getUserProfile(firebaseUser.uid);
                } catch {
                    // First-login profile creation failed · say so instead of
                    // degrading silently.
                    setAuthError('Signed in but your profile could not be created · try again later');
                }
            }
            setFirestoreProfile(profile);
        } catch {
            // Firestore may not be reachable (e.g. rules not set) — degrade gracefully
            setFirestoreProfile(null);
        }
    };

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            setUser(firebaseUser);
            if (firebaseUser) {
                await loadProfile(firebaseUser);
                void resolveAdmin(firebaseUser);
            } else {
                setFirestoreProfile(null);
                setIsAdmin(false);
            }
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    const refreshProfile = async () => {
        if (user) await loadProfile(user);
    };

    const signInWithGoogle = async (): Promise<boolean> => {
        setAuthError(null);
        track('sign_in_start');
        try {
            await signInWithPopup(auth, googleProvider);
            track('sign_in_success');
            return true;
        } catch (error) {
            const code = (error as { code?: string })?.code ?? 'unknown';
            setAuthError(signInErrorCopy(code));
            track('sign_in_error', { code });
            console.error('Sign-in error:', error);
            return false;
        }
    };

    const signOut = async () => {
        try {
            await firebaseSignOut(auth);
            setFirestoreProfile(null);
            setAuthError(null);
        } catch (error) {
            console.error('Sign-out error:', error);
        }
    };

    return (
        <AuthContext.Provider value={{ user, loading, isAdmin, firestoreProfile, authError, refreshProfile, signInWithGoogle, signOut }}>
            {children}
        </AuthContext.Provider>
    );
}
