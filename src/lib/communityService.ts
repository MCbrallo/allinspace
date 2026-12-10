import {
    collection, addDoc, updateDoc, deleteDoc,
    doc, getDocs, query, where, orderBy, limit,
    onSnapshot, serverTimestamp, Timestamp, getDoc, setDoc
} from 'firebase/firestore';
import { db } from '@/lib/firebase';

// ── User Profile ─────────────────────────────────────────────────────────────

export interface UserProfile {
    uid: string;
    displayName: string;
    /** Optional and no longer written · see AuthProvider. Existing documents
     *  may still carry it; the read rule no longer exposes them publicly. */
    email?: string;
    photoURL: string;
    country: string;        // ISO alpha-2 or friendly name
    countryCode: string;    // 2-letter ISO for flag emoji
    bio: string;
    role: string;
    isPublic: boolean;
    joinedAt: Timestamp | null;
    contributions: number;
    countryExpert: string[];  // ISO3 codes where this user is a designated expert
}

export async function upsertUserProfile(uid: string, data: Partial<UserProfile>) {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
        await updateDoc(ref, data);
    } else {
        await setDoc(ref, { ...data, joinedAt: serverTimestamp(), contributions: 0, countryExpert: [] });
    }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? { uid: snap.id, ...snap.data() } as UserProfile : null;
}

export async function getPublicProfiles(limitN = 20): Promise<UserProfile[]> {
    const q = query(
        collection(db, 'users'),
        where('isPublic', '==', true)
    );
    const snap = await getDocs(q);
    const results = snap.docs.map(d => ({ uid: d.id, ...d.data() }) as UserProfile);
    return results.sort((a, b) => (b.contributions || 0) - (a.contributions || 0)).slice(0, limitN);
}

// ── Endorsements ──────────────────────────────────────────────────────────────

// ── Notifications ─────────────────────────────────────────────────────────────

export interface AppNotification {
    id?: string;
    uid: string;        // recipient
    message: string;
    type: 'approved' | 'rejected' | 'endorsed' | 'system';
    link: string;
    read: boolean;
    createdAt: Timestamp | null;
}

// ── User-specific queries (for public profile) ────────────────────────────────

export async function getUserBlogPosts(uid: string): Promise<BlogPost[]> {
    const q = query(
        collection(db, 'blog_posts'),
        where('uid', '==', uid),
        where('status', '==', 'published')
    );
    const snap = await getDocs(q);
    const results = snap.docs.map(d => ({ id: d.id, ...d.data() }) as BlogPost);
    return results.sort((a, b) => (b.publishedAt?.seconds || 0) - (a.publishedAt?.seconds || 0));
}

// ── Contributions ────────────────────────────────────────────────────────────

export interface Contribution {
    id?: string;
    uid: string;
    authorName: string;
    authorCountry: string;
    authorCountryCode: string;
    isoTarget: string;
    countryName: string;
    category: 'space_program' | 'media_freedom' | 'connectivity' | 'trust_science' | 'general';
    title: string;
    body: string;
    excerpt: string;
    sourceUrl: string;
    status: 'pending' | 'approved' | 'rejected';
    createdAt: Timestamp | null;
    adminNote?: string;
    endorsements?: string[];  // array of uids who endorsed
}

export async function getContributions(status?: Contribution['status']): Promise<Contribution[]> {
    const q = status
        ? query(collection(db, 'contributions'), where('status', '==', status))
        : query(collection(db, 'contributions'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    const results = snap.docs.map(d => ({ id: d.id, ...d.data() }) as Contribution);
    return status ? results.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)) : results;
}

export async function updateContributionStatus(id: string, status: Contribution['status'], adminNote?: string) {
    await updateDoc(doc(db, 'contributions', id), { status, ...(adminNote ? { adminNote } : {}) });
}

// ── Data Flags ───────────────────────────────────────────────────────────────

export interface DataFlag {
    id?: string;
    uid: string;
    authorName: string;
    isoTarget: string;
    countryName: string;
    metricKey: string;
    metricLabel: string;
    currentValue: string;
    suggestedValue: string;
    sourceUrl: string;
    status: 'pending' | 'incorporated' | 'dismissed';
    createdAt: Timestamp | null;
}

// ── Country Comments / Perspectives ─────────────────────────────────────────

export interface CountryComment {
    id?: string;
    uid: string;
    authorName: string;
    authorCountry: string;
    authorCountryCode: string;
    isoTarget: string;
    text: string;
    status: 'pending' | 'approved' | 'rejected';
    createdAt: Timestamp | null;
}

// ── Blog Posts ───────────────────────────────────────────────────────────────

export interface BlogPost {
    id?: string;
    uid: string;
    authorName: string;
    authorCountry: string;
    authorCountryCode: string;
    title: string;
    body: string;
    excerpt: string;
    tags: string[];
    status: 'pending' | 'published' | 'rejected';
    createdAt: Timestamp | null;
    publishedAt: Timestamp | null;
}

export async function getAllBlogPosts(): Promise<BlogPost[]> {
    const q = query(collection(db, 'blog_posts'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }) as BlogPost);
}

export async function deleteBlogPost(id: string) {
    await deleteDoc(doc(db, 'blog_posts', id));
}

// ── Activity Feed ─────────────────────────────────────────────────────────────
