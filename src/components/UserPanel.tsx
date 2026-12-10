'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { upsertUserProfile, getUserProfile, getUserBlogPosts, type UserProfile, type BlogPost } from '@/lib/communityService';
import T from '@/components/T';
import {
    User, Save, Check, LogOut, Globe, Lock,
    FileText, PenLine, Calendar, ChevronRight,
} from 'lucide-react';
import { useIsMobile } from '@/lib/useIsMobile';
import { track } from '@/lib/analytics';
import FlagImg from '@/components/FlagImg';

// ── Style constants ────────────────────────────────────────────────
const S = {
    font: "'Inter', sans-serif",
    serif: "'Newsreader', serif",
    bg: '#F8F7F5',
    card: '#FFFFFF',
    border: '#E8E6E1',
    navy: '#0A192F',
    gold: '#C4A77D',
    muted: '#64748B',
    green: '#10B981',
    red: '#EF4444',
};

const ROLES = ['Researcher', 'Journalist', 'Policy Analyst', 'Engineer / Scientist', 'Student', 'Space Professional', 'NGO / Civil Society', 'Other'];



// ── Main Component ─────────────────────────────────────────────────
export default function UserPanel() {
    const { user, refreshProfile, firestoreProfile, signOut } = useAuth();
    const isMobile = useIsMobile();
    const px = isMobile ? 16 : 48;

    // ── Identity ──────────────────────────────────────────────────
    const [profile, setProfile] = useState<Partial<UserProfile>>({
        displayName: '', country: '', countryCode: '', bio: '', role: '', isPublic: false, photoURL: '',
    });
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileSaved, setProfileSaved] = useState(false);
    const [profileError, setProfileError] = useState<string | null>(null);

    useEffect(() => {
        if (!user) return;
        getUserProfile(user.uid).then(p => {
            if (p) setProfile(p);
            else setProfile(prev => ({ ...prev, displayName: user.displayName || '', photoURL: user.photoURL || '' }));
        });
    }, [user?.uid]);

    const saveProfile = async () => {
        if (!user) return;
        setProfileLoading(true);
        setProfileError(null);
        try {
            await upsertUserProfile(user.uid, {
                uid: user.uid,
                email: user.email || '',
                photoURL: profile.photoURL || user.photoURL || '',
                displayName: profile.displayName || user.displayName || '',
                country: profile.country || '',
                countryCode: profile.countryCode || '',
                bio: profile.bio || '',
                role: profile.role || '',
                isPublic: profile.isPublic || false,
            });
            setProfileSaved(true);
            await refreshProfile();
            setTimeout(() => setProfileSaved(false), 2500);
        } catch (error) {
            track('profile_save_error');
            setProfileError('Your profile could not be saved · check your connection and try again');
            console.error('Profile save error:', error);
        } finally {
            setProfileLoading(false);
        }
    };

    // ── Blog Posts ─────────────────────────────────────────────────
    const [posts, setPosts] = useState<BlogPost[]>([]);
    const [postsLoading, setPostsLoading] = useState(true);

    useEffect(() => {
        if (!user) return;
        setPostsLoading(true);
        getUserBlogPosts(user.uid).then(p => { setPosts(p); setPostsLoading(false); }).catch(() => setPostsLoading(false));
    }, [user?.uid]);

    // ── Sign-in gate ──────────────────────────────────────────────
    if (!user) {
        return (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: S.bg }}>
                <div style={{ textAlign: 'center', maxWidth: 380 }}>
                    <div style={{
                        width: 64, height: 64, borderRadius: '50%',
                        background: `linear-gradient(135deg, ${S.navy}08, ${S.gold}15)`,
                        border: `1px solid ${S.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        margin: '0 auto 24px', boxShadow: '0 4px 24px rgba(10,25,47,0.04)',
                    }}>
                        <Lock size={24} color={S.muted} strokeWidth={1.5} />
                    </div>
                    <h2 style={{ fontFamily: S.serif, fontSize: 28, color: S.navy, marginBottom: 8, fontWeight: 400 }}>
                        <T>Sign In Required</T>
                    </h2>
                    <p style={{ fontFamily: S.font, fontSize: 14, color: S.muted, lineHeight: 1.6 }}>
                        <T>Please sign in to access your intelligence profile and personalization features.</T>
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div style={{ flex: 1, overflow: 'auto', background: S.bg }}>
            <div style={{ maxWidth: 860, margin: '0 auto', padding: `0 ${px}px` }}>

                {/* ══════════════════ SECTION 1: IDENTITY ══════════════════ */}
                <section style={{ paddingTop: 36, paddingBottom: 32 }}>
                    <SectionLabel icon={User} label="Analyst Identity" />

                    <div style={{
                        background: S.card, border: `1px solid ${S.border}`, borderRadius: 2,
                        padding: isMobile ? 20 : 32, position: 'relative',
                        boxShadow: '0 1px 3px rgba(10,25,47,0.03)',
                    }}>
                        {/* Header row: avatar + name + email */}
                        <div style={{ display: 'flex', alignItems: isMobile ? 'flex-start' : 'center', gap: 20, marginBottom: 28, flexDirection: isMobile ? 'column' : 'row' }}>
                            <div style={{ position: 'relative', flexShrink: 0 }}>
                                {profile.photoURL ? (
                                    <img src={profile.photoURL} alt="" referrerPolicy="no-referrer"
                                        style={{ width: 72, height: 72, borderRadius: '50%', border: `2px solid ${S.border}`, objectFit: 'cover' }}
                                        onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                                ) : (
                                    <div style={{
                                        width: 72, height: 72, borderRadius: '50%',
                                        background: `linear-gradient(135deg, ${S.navy}0D, ${S.gold}20)`,
                                        border: `1px solid ${S.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: 28, fontWeight: 500, color: S.navy, fontFamily: S.serif,
                                    }}>
                                        {(profile.displayName || user.displayName || '?')[0]}
                                    </div>
                                )}
                                {profile.countryCode?.length === 2 && (
                                    <div style={{
                                        position: 'absolute', bottom: -2, right: -6, overflow: 'hidden',
                                        border: '2px solid #fff', borderRadius: 2, lineHeight: 0,
                                        boxShadow: '0 1px 4px rgba(0,0,0,0.12)',
                                    }}>
                                        <FlagImg code={profile.countryCode} width={20}
                                            alt={profile.countryCode} style={{ display: 'block' }} />
                                    </div>
                                )}
                                {/* Upload overlay */}
                                <label style={{
                                    position: 'absolute', inset: 0, borderRadius: '50%', cursor: 'pointer',
                                    background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    transition: 'all 200ms', opacity: 0,
                                }}
                                    onMouseOver={e => { e.currentTarget.style.background = 'rgba(10,25,47,0.4)'; e.currentTarget.style.opacity = '1'; }}
                                    onMouseOut={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.opacity = '0'; }}
                                >
                                    <User size={20} color="#fff" />
                                    <input type="file" accept="image/*" style={{ display: 'none' }}
                                        onChange={e => {
                                            const file = e.target.files?.[0];
                                            if (!file) return;
                                            if (file.size > 300 * 1024) { alert('Please choose an image under 300 KB.'); return; }
                                            const reader = new FileReader();
                                            reader.onload = ev => setProfile(p => ({ ...p, photoURL: ev.target?.result as string }));
                                            reader.readAsDataURL(file);
                                        }}
                                    />
                                </label>
                            </div>
                            <div style={{ flex: 1 }}>
                                <h1 style={{ fontFamily: S.serif, fontSize: 26, fontWeight: 400, color: S.navy, margin: 0 }}>
                                    {firestoreProfile?.displayName || user.displayName || <T>My Profile</T>}
                                </h1>
                                <p style={{ fontFamily: S.font, fontSize: 12, color: S.muted, margin: '4px 0 0', letterSpacing: '0.02em' }}>
                                    {user.email}
                                    {firestoreProfile?.role && (
                                        <span style={{ marginLeft: 10, padding: '2px 8px', background: `${S.gold}12`, border: `1px solid ${S.gold}30`, borderRadius: 10, fontSize: 10, fontWeight: 600, color: S.gold }}>
                                            {firestoreProfile.role}
                                        </span>
                                    )}
                                </p>
                            </div>
                        </div>

                        {/* Fields grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 16, marginBottom: 20 }}>
                            <Field label="Display Name">
                                <input value={profile.displayName || ''} onChange={e => setProfile(p => ({ ...p, displayName: e.target.value }))}
                                    placeholder={user.displayName || 'Your name'} style={inputStyle} />
                            </Field>
                            <Field label="Role / Profession">
                                <select value={profile.role || ''} onChange={e => setProfile(p => ({ ...p, role: e.target.value }))}
                                    style={{ ...inputStyle, appearance: 'none' }}>
                                    <option value="">Select a role…</option>
                                    {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                                </select>
                            </Field>
                            <Field label="Country / Location">
                                <input value={profile.country || ''} onChange={e => setProfile(p => ({ ...p, country: e.target.value }))}
                                    placeholder="e.g. Spain" style={inputStyle} />
                            </Field>
                            <Field label="Country Code (2 letters)" trailing={
                                profile.countryCode?.length === 2 ? (
                                    <FlagImg code={profile.countryCode} width={20} style={{ borderRadius: 1 }} />
                                ) : undefined
                            }>
                                <input value={profile.countryCode || ''} onChange={e => setProfile(p => ({ ...p, countryCode: e.target.value.slice(0, 2).toUpperCase() }))}
                                    placeholder="e.g. ES" maxLength={2} style={{ ...inputStyle, textTransform: 'uppercase', letterSpacing: '0.15em', maxWidth: 100 }} />
                            </Field>
                        </div>

                        <Field label="Short Bio">
                            <textarea value={profile.bio || ''} onChange={e => setProfile(p => ({ ...p, bio: e.target.value }))}
                                placeholder="A sentence about your background or interest in space…"
                                rows={2} style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.7 }} />
                        </Field>

                        {/* Save.
                            The "Public profile · Visible in Community" toggle was
                            removed. It promised a Community surface
                            that does not exist: getPublicProfiles has no callers
                            and /u/[uid] redirects to /explore. What it did do was
                            set isPublic true, which the deployed Firestore read
                            rule treated as consent for ANYONE holding the public
                            web key to read the whole profile document, email and
                            photo included. An audit read a real address out of
                            production that way. So the control published personal
                            data in exchange for nothing, and it is gone until
                            there is a real public profile page fed by a
                            collection that holds only public fields. */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', marginTop: 20, flexWrap: 'wrap', gap: 12 }}>
                            <button onClick={saveProfile} disabled={profileLoading} style={{
                                fontFamily: S.font, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                                textTransform: 'uppercase', border: 'none', borderRadius: 2,
                                padding: '10px 24px', cursor: 'pointer', transition: 'all 200ms',
                                display: 'inline-flex', alignItems: 'center', gap: 6, color: '#fff',
                                background: profileSaved ? S.green : S.navy,
                                opacity: profileLoading ? 0.6 : 1,
                                boxShadow: '0 2px 8px rgba(10,25,47,0.12)',
                            }}>
                                {profileSaved ? <><Check size={13} strokeWidth={2.5} /> Saved</> : profileLoading ? 'Saving…' : <><Save size={13} strokeWidth={2} /> Save Profile</>}
                            </button>
                        </div>
                        {profileError && (
                            <p style={{ fontFamily: S.font, fontSize: 11, lineHeight: 1.5, color: '#C2502E', margin: '10px 0 0', textAlign: 'right' }}>
                                {profileError}
                            </p>
                        )}
                    </div>
                </section>

                <Divider />

                {/* ══════════════════ SECTION 2: YOUR PUBLICATIONS ══════════════════ */}
                <section style={{ paddingBottom: 32 }}>
                    <SectionLabel icon={FileText} label="Your Publications" />

                    {postsLoading ? (
                        <div style={{
                            background: S.card, border: `1px solid ${S.border}`, borderRadius: 2,
                            padding: '48px 28px', textAlign: 'center',
                        }}>
                            <div style={{ fontFamily: S.font, fontSize: 12, color: S.muted, letterSpacing: '0.04em' }}>
                                <T>Loading publications…</T>
                            </div>
                        </div>
                    ) : posts.length === 0 ? (
                        /* Empty state */
                        <div style={{
                            background: S.card, border: `1px solid ${S.border}`, borderRadius: 2,
                            padding: isMobile ? '40px 20px' : '56px 40px', textAlign: 'center',
                            position: 'relative', overflow: 'hidden',
                        }}>
                            {/* Decorative lines */}
                            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg, transparent, ${S.gold}30, transparent)` }} />
                            <div style={{
                                width: 56, height: 56, borderRadius: '50%', margin: '0 auto 20px',
                                background: `linear-gradient(135deg, ${S.navy}08, ${S.gold}12)`,
                                border: `1px solid ${S.border}`,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                                <PenLine size={22} color={S.gold} strokeWidth={1.5} />
                            </div>
                            <h3 style={{ fontFamily: S.serif, fontSize: 20, fontWeight: 400, color: S.navy, margin: '0 0 8px' }}>
                                <T>No publications yet</T>
                            </h3>
                            <p style={{ fontFamily: S.font, fontSize: 13, color: S.muted, margin: 0, lineHeight: 1.6, maxWidth: 360, marginLeft: 'auto', marginRight: 'auto' }}>
                                <T>Publishing is not available yet.</T>
                            </p>
                        </div>
                    ) : (
                        /* Posts list */
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            {posts.map(post => (
                                <a key={post.id} href={`/blog/${post.id}`} style={{
                                    background: S.card, border: `1px solid ${S.border}`, borderRadius: 2,
                                    padding: isMobile ? 16 : 24, textDecoration: 'none',
                                    display: 'block', transition: 'all 200ms', position: 'relative',
                                    boxShadow: '0 1px 3px rgba(10,25,47,0.03)',
                                }}
                                    onMouseOver={e => { e.currentTarget.style.borderColor = S.gold; e.currentTarget.style.boxShadow = '0 4px 16px rgba(10,25,47,0.06)'; }}
                                    onMouseOut={e => { e.currentTarget.style.borderColor = S.border; e.currentTarget.style.boxShadow = '0 1px 3px rgba(10,25,47,0.03)'; }}
                                >
                                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <h4 style={{
                                                fontFamily: S.serif, fontSize: 18, fontWeight: 400, color: S.navy,
                                                margin: '0 0 8px', lineHeight: 1.3,
                                            }}>
                                                {post.title}
                                            </h4>
                                            {post.excerpt && (
                                                <p style={{
                                                    fontFamily: S.font, fontSize: 12, color: S.muted,
                                                    margin: '0 0 12px', lineHeight: 1.6,
                                                    display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                                                    overflow: 'hidden',
                                                }}>
                                                    {post.excerpt}
                                                </p>
                                            )}
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                                                {/* Date */}
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                                    <Calendar size={11} color={S.muted} strokeWidth={1.5} />
                                                    <span style={{ fontFamily: S.font, fontSize: 10, color: S.muted }}>
                                                        {post.publishedAt ? new Date(post.publishedAt.seconds * 1000).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'Draft'}
                                                    </span>
                                                </div>
                                                {/* Tags */}
                                                {post.tags?.slice(0, 3).map(tag => (
                                                    <span key={tag} style={{
                                                        fontFamily: S.font, fontSize: 9, fontWeight: 600, letterSpacing: '0.06em',
                                                        textTransform: 'uppercase', color: S.gold,
                                                        padding: '2px 8px', borderRadius: 10,
                                                        background: `${S.gold}10`, border: `1px solid ${S.gold}20`,
                                                    }}>
                                                        {tag}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                        <ChevronRight size={16} color={S.muted} style={{ flexShrink: 0, marginTop: 4 }} />
                                    </div>
                                </a>
                            ))}
                        </div>
                    )}
                </section>

                <Divider />

                {/* ══════════════════ SECTION 3: PLATFORM SETTINGS ══════════════════ */}
                <section style={{ paddingBottom: 48 }}>
                    <SectionLabel icon={Globe} label="Platform & Account" />

                    <div style={{
                        background: S.card, border: `1px solid ${S.border}`, borderRadius: 2,
                        boxShadow: '0 1px 3px rgba(10,25,47,0.03)', overflow: 'hidden',
                    }}>


                        {/* Account info */}
                        <SettingsRow
                            icon={User}
                            title="Google Account"
                            description={user.email || ''}
                            action={
                                <span style={{ fontFamily: S.font, fontSize: 10, color: S.muted, padding: '4px 10px', background: `${S.green}10`, border: `1px solid ${S.green}25`, borderRadius: 10 }}>
                                    Connected
                                </span>
                            }
                            border
                        />

                        {/* Sign Out */}
                        <SettingsRow
                            icon={LogOut}
                            title="Sign Out"
                            description="End your session on this device"
                            action={
                                <button onClick={() => signOut()} style={{
                                    fontFamily: S.font, fontSize: 10, fontWeight: 600, letterSpacing: '0.08em',
                                    textTransform: 'uppercase', border: `1px solid ${S.red}30`, borderRadius: 2,
                                    padding: '6px 16px', cursor: 'pointer', color: S.red, background: `${S.red}06`,
                                    display: 'inline-flex', alignItems: 'center', gap: 6, transition: 'all 150ms',
                                }}>
                                    <LogOut size={12} /> Sign Out
                                </button>
                            }
                        />
                    </div>
                </section>
            </div>
        </div>
    );
}

// ── Sub-components ─────────────────────────────────────────────────

const inputStyle: React.CSSProperties = {
    fontFamily: "'Inter', sans-serif", fontSize: 13, padding: '9px 14px',
    border: '1px solid #E8E6E1', borderRadius: 2, outline: 'none',
    width: '100%', boxSizing: 'border-box', color: '#0A192F',
    transition: 'border-color 200ms',
};

function SectionLabel({ icon: Icon, label }: { icon: React.ElementType; label: string }) {
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <Icon size={15} color={S.gold} strokeWidth={1.5} />
            <h2 style={{
                fontFamily: S.serif, fontSize: 20, fontWeight: 400, color: S.navy, margin: 0,
            }}>
                <T>{label}</T>
            </h2>
        </div>
    );
}

function Field({ label, children, trailing }: { label: string; children: React.ReactNode; trailing?: React.ReactNode }) {
    return (
        <div style={{ marginBottom: 4 }}>
            <label style={{
                fontFamily: S.font, fontSize: 9, fontWeight: 700, letterSpacing: '0.12em',
                color: S.muted, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6,
                marginBottom: 6,
            }}>
                {label}
                {trailing}
            </label>
            {children}
        </div>
    );
}

function Divider() {
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, margin: '0 0 24px' }}>
            <div style={{ flex: 1, height: 1, background: S.border }} />
            <div style={{ width: 4, height: 4, borderRadius: '50%', background: S.gold, opacity: 0.4 }} />
            <div style={{ flex: 1, height: 1, background: S.border }} />
        </div>
    );
}

function StatCard({ label, value, sub, accent }: { label: string; value: string; sub: string; accent: string }) {
    return (
        <div style={{
            background: S.card, border: `1px solid ${S.border}`, borderRadius: 2,
            padding: '18px 16px', boxShadow: '0 1px 3px rgba(10,25,47,0.03)',
            borderTop: `3px solid ${accent}`,
        }}>
            <div style={{ fontFamily: S.font, fontSize: 9, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: S.muted, marginBottom: 8 }}>
                <T>{label}</T>
            </div>
            <div style={{ fontFamily: S.serif, fontSize: 24, fontWeight: 400, color: S.navy, marginBottom: 4 }}>
                {value}
            </div>
            <div style={{ fontFamily: S.font, fontSize: 10, color: S.muted }}>
                {sub}
            </div>
        </div>
    );
}

function DarkStatCard({ label, value, icon: Icon }: { label: string; value: string; icon: React.ElementType }) {
    return (
        <div style={{
            background: 'rgba(255,255,255,0.05)', borderRadius: 2, padding: '14px 12px',
            border: '1px solid rgba(255,255,255,0.06)',
        }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <Icon size={11} color="rgba(196,167,125,0.7)" strokeWidth={1.5} />
                <span style={{ fontFamily: S.font, fontSize: 8, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(248,250,252,0.4)' }}>
                    <T>{label}</T>
                </span>
            </div>
            <div style={{ fontFamily: S.serif, fontSize: 22, fontWeight: 400, color: '#F8FAFC' }}>
                {value}
            </div>
        </div>
    );
}

function SettingsRow({ icon: Icon, title, description, action, border = false }: {
    icon: React.ElementType; title: string; description: string; action: React.ReactNode; border?: boolean;
}) {
    return (
        <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '18px 24px', borderBottom: border ? `1px solid ${S.border}` : 'none',
            gap: 16, flexWrap: 'wrap',
        }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1, minWidth: 200 }}>
                <div style={{
                    width: 36, height: 36, borderRadius: '50%',
                    background: `${S.navy}06`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                    <Icon size={15} color={S.muted} strokeWidth={1.5} />
                </div>
                <div>
                    <div style={{ fontFamily: S.font, fontSize: 13, fontWeight: 600, color: S.navy }}><T>{title}</T></div>
                    <div style={{ fontFamily: S.font, fontSize: 11, color: S.muted, marginTop: 2 }}>{description}</div>
                </div>
            </div>
            {action}
        </div>
    );
}
