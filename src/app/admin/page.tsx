'use client';

import { useAuth } from '@/components/AuthProvider';
import { useState, useEffect, useMemo } from 'react';
import UserPanel from '@/components/UserPanel';
import { ATLAS_INDEX } from '@/lib/atlasIndex';
import { getAllSpaceProfiles } from '@/lib/spaceEnvironmentData';
import {
    getContributions, updateContributionStatus,
    getAllBlogPosts, deleteBlogPost,
    type Contribution, type BlogPost
} from '@/lib/communityService';
import {
    LayoutDashboard, Wrench, Newspaper, Users, TrendingUp, UserCircle,
    Globe, Rocket, Rss, Search as SearchIcon, Activity, Shield,
    RefreshCw, Play, FileText, Info, Eye, AlertTriangle, CheckCircle2,
    XCircle, Clock, Users2, ChevronRight, ExternalLink, Radio
} from 'lucide-react';
import T from '@/components/T';
import { useIsMobile } from '@/lib/useIsMobile';
import { adminFetch } from '@/lib/adminClient';

// ── Style constants ─────────────────────────────────────────────────
const S = {
    font: "'Inter', sans-serif",
    serif: "'Newsreader', serif",
    bg: '#F8F7F5',
    card: '#FFFFFF',
    border: '#E2E8F0',
    navy: '#0A192F',
    gold: '#C4A77D',
    muted: '#64748B',
    accent: '#3B82F6',
    green: '#10B981',
    red: '#EF4444',
    orange: '#F59E0B',
};

const cardStyle = {
    background: S.card, border: `1px solid ${S.border}`, borderRadius: 2, padding: 28, marginBottom: 20,
};

type AdminTab = 'dashboard' | 'tools' | 'news' | 'users' | 'analytics' | 'user_view' | 'community';

// ── REAL news sources from /api/space-news/route.ts ─────────────────
const REAL_NEWS_SOURCES = [
    { name: 'SpaceNews', url: 'https://spacenews.com/feed/', tier: 'Tier 1: Dedicated Space News' },
    { name: 'NASASpaceflight', url: 'https://www.nasaspaceflight.com/feed/', tier: 'Tier 1: Dedicated Space News' },
    { name: 'Spaceflight Now', url: 'https://spaceflightnow.com/feed/', tier: 'Tier 1: Dedicated Space News' },
    { name: 'Space.com', url: 'https://www.space.com/feeds/all', tier: 'Tier 1: Dedicated Space News' },
    { name: 'Teslarati', url: 'https://www.teslarati.com/feed/', tier: 'Tier 1: Dedicated Space News' },
    { name: 'Ars Technica Space', url: 'https://arstechnica.com/tag/space/feed/', tier: 'Tier 1: Dedicated Space News' },
    { name: 'European Spaceflight', url: 'https://europeanspaceflight.com/feed/', tier: 'Tier 1: Dedicated Space News' },
    { name: 'Space Policy Online', url: 'https://spacepolicyonline.com/feed/', tier: 'Tier 1: Dedicated Space News' },
    { name: 'Spaceflight Insider', url: 'https://www.spaceflightinsider.com/feed/', tier: 'Tier 1: Dedicated Space News' },
    { name: 'TLP Network', url: 'https://tlpnetwork.com/feed', tier: 'Tier 1: Dedicated Space News' },
    { name: 'NASA Breaking News', url: 'https://www.nasa.gov/rss/dyn/breaking_news.rss', tier: 'Tier 2: Agency Feeds' },
    { name: 'ESA Space News', url: 'https://www.esa.int/rssfeed/Our_Activities/Space_News', tier: 'Tier 2: Agency Feeds' },
    { name: 'NASA Artemis Blog', url: 'https://blogs.nasa.gov/artemis/feed/', tier: 'Tier 2: Agency Feeds' },
    { name: 'JPL News', url: 'https://www.jpl.nasa.gov/feeds/news/', tier: 'Tier 2: Agency Feeds' },
    { name: 'Phys.org Space', url: 'https://phys.org/rss-feed/space-news/', tier: 'Tier 3: Mainstream' },
    { name: 'ScienceDaily Space', url: 'https://www.sciencedaily.com/rss/space_time.xml', tier: 'Tier 3: Mainstream' },
    { name: 'Universe Today', url: 'https://www.universetoday.com/feed/', tier: 'Tier 3: Mainstream' },
    { name: 'Sky & Telescope', url: 'https://skyandtelescope.org/feed/', tier: 'Tier 3: Mainstream' },
    { name: 'Satellite Today', url: 'https://www.satellitetoday.com/feed/', tier: 'Tier 4: Industry' },
    { name: 'Space Industry News', url: 'https://spaceindustrynews.com/feed/', tier: 'Tier 4: Industry' },
    { name: 'Google News (Space)', url: 'https://news.google.com/rss/search?q=space+launch', tier: 'Aggregator' },
];

// ── Main Component ──────────────────────────────────────────────────
export default function AdminPage() {
    const { user, loading, isAdmin, signInWithGoogle } = useAuth();
    const isMobile = useIsMobile();
    const px = isMobile ? '16px' : '48px';
    const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
    const [auditStatus, setAuditStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
    const [updateStatus, setUpdateStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
    const [report, setReport] = useState<string | null>(null);
    const [statusMessage, setStatusMessage] = useState('');
    const [auditOutput, setAuditOutput] = useState('');
    const [updateOutput, setUpdateOutput] = useState('');
    const [auditType, setAuditType] = useState<'communication' | 'space_environment'>('communication');
    const [selectedCountries, setSelectedCountries] = useState<string[]>(['USA', 'GBR', 'FRA', 'DEU', 'JPN']);
    const [countrySearch, setCountrySearch] = useState('');
    const [feedStatuses, setFeedStatuses] = useState<Record<string, { status: 'unknown' | 'ok' | 'error' | 'warning'; checkedAt?: string; detail?: string; items?: number }>>({});
    const [checkingFeeds, setCheckingFeeds] = useState(false);
    const [analytics, setAnalytics] = useState<any>(null);
    const [firebaseUsers, setFirebaseUsers] = useState<any[]>([]);
    const [usersLoading, setUsersLoading] = useState(false);
    const [usersError, setUsersError] = useState<string | null>(null);
    const gaConfigured = !!process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

    // Dynamic stat cards from actual system data (hooks must be before early returns)
    const dossierCount = useMemo(() => Object.keys(ATLAS_INDEX).length, []);
    const spaceProfilesList = useMemo(() => getAllSpaceProfiles(), []);

    const tabDefs: { key: AdminTab; Icon: React.ElementType; label: string }[] = [
        { key: 'dashboard', Icon: LayoutDashboard, label: 'Dashboard' },
        { key: 'tools', Icon: Wrench, label: 'Data Tools' },
        { key: 'news', Icon: Newspaper, label: 'News Sources' },
        { key: 'users', Icon: Users, label: 'Users' },
        { key: 'community', Icon: Users2, label: 'Community' },
        { key: 'analytics', Icon: TrendingUp, label: 'Analytics' },
        { key: 'user_view', Icon: UserCircle, label: 'User View' },
    ];

    // Community moderation state
    const [contributions, setContributions] = useState<Contribution[]>([]);
    const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
    const [communityTab, setCommunityTab] = useState<'contributions' | 'blog'>('contributions');

    const loadCommunity = async () => {
        const [c, b] = await Promise.all([
            getContributions('pending'),
            getAllBlogPosts(),
        ]);
        setContributions(c);
        setBlogPosts(b);
    };

    const handleDownloadContributions = () => {
        const dataStr = JSON.stringify(contributions, null, 2);
        const blob = new Blob([dataStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `intelligence_queue_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    useEffect(() => { if (isAdmin) { loadCommunity(); } }, [isAdmin]);

    useEffect(() => {
        if (isAdmin) {
            loadReport();
            fetchUsers();
        }
    }, [isAdmin]);

    const fetchUsers = async () => {
        setUsersLoading(true);
        setUsersError(null);
        try {
            const res = await adminFetch('/api/admin/users');
            const data = await res.json();
            if (res.ok) {
                setFirebaseUsers(data.users || []);
            } else {
                setUsersError(data.detail || data.error || 'Failed to load users');
            }
        } catch (e: any) {
            setUsersError(e.message || 'Network error');
        } finally {
            setUsersLoading(false);
        }
    };

    const loadReport = async () => {
        try { const res = await adminFetch('/api/admin/report'); if (res.ok) { const data = await res.json(); setReport(data.content); } } catch {}
    };
    const runAudit = async () => {
        if (selectedCountries.length === 0) { setStatusMessage('Select at least one country'); return; }
        setAuditStatus('running'); setStatusMessage(`Running ${auditType === 'space_environment' ? 'Space Environment' : 'Communication'} audit for ${selectedCountries.length} countries...`); setAuditOutput('');
        try {
            const res = await adminFetch('/api/admin/audit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ countries: selectedCountries, type: auditType }),
            });
            const contentType = res.headers.get('content-type') || '';
            if (!contentType.includes('application/json')) {
                const text = await res.text();
                setAuditStatus('error'); setStatusMessage('Audit failed: server returned non-JSON response (possible timeout)'); setAuditOutput(text.slice(0, 500)); return;
            }
            const data = await res.json();
            if (res.ok) { setAuditStatus('done'); setStatusMessage('Audit complete!'); setAuditOutput(data.output || ''); loadReport(); }
            else { setAuditStatus('error'); setStatusMessage(data.error || 'Audit failed'); setAuditOutput(data.output || data.message || ''); }
        } catch (e: any) { setAuditStatus('error'); setStatusMessage(`Error: ${e.message}`); }
    };
    const runUpdate = async () => {
        setUpdateStatus('running'); setStatusMessage('Applying updates...'); setUpdateOutput('');
        try {
            const res = await adminFetch('/api/admin/update', { method: 'POST' }); const data = await res.json();
            if (res.ok) { setUpdateStatus('done'); setStatusMessage('Updates applied!'); setUpdateOutput(data.output || ''); }
            else { setUpdateStatus('error'); setStatusMessage(data.error || 'Update failed'); setUpdateOutput(data.output || ''); }
        } catch (e: any) { setUpdateStatus('error'); setStatusMessage(`Error: ${e.message}`); }
    };

    // Check individual RSS feed health via server-side proxy
    const checkFeedHealth = async (url: string): Promise<{ status: 'ok' | 'warning' | 'error'; detail?: string; items?: number }> => {
        try {
            const res = await adminFetch(`/api/admin/check-feed?url=${encodeURIComponent(url)}`);
            const data = await res.json();
            return {
                status: data.status,
                detail: data.error || (data.status === 'warning' ? 'No RSS/XML content' : `${data.itemCount || 0} items`),
                items: data.itemCount,
            };
        } catch {
            return { status: 'error', detail: 'Network error' };
        }
    };

    const checkAllFeeds = async () => {
        setCheckingFeeds(true);
        const results: Record<string, { status: 'ok' | 'error' | 'warning' | 'unknown'; checkedAt?: string; detail?: string; items?: number }> = {};

        // Check all feeds in parallel batches of 4
        for (let i = 0; i < REAL_NEWS_SOURCES.length; i += 4) {
            const batch = REAL_NEWS_SOURCES.slice(i, i + 4);
            const checks = await Promise.all(batch.map(async (feed) => {
                const result = await checkFeedHealth(feed.url);
                return { url: feed.url, ...result };
            }));
            for (const check of checks) {
                results[check.url] = {
                    status: check.status,
                    checkedAt: new Date().toLocaleTimeString(),
                    detail: check.detail,
                    items: check.items,
                };
            }
            setFeedStatuses({ ...results });
        }
        setFeedStatuses(results);
        setCheckingFeeds(false);
    };

    if (loading) {
        return (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: S.bg }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', border: '2px solid #E2E8F0', borderTopColor: S.navy, animation: 'spin 0.8s linear infinite' }} />
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    if (!user || !isAdmin) {
        return (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#040b16', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', inset: 0, backgroundImage: `linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)`, backgroundSize: '60px 60px' }} />
                <div style={{ position: 'absolute', width: 500, height: 500, borderRadius: '50%', background: 'radial-gradient(circle, rgba(196,167,125,0.06) 0%, transparent 70%)', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }} />
                <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0, maxWidth: 420, textAlign: 'center' }}>
                    <div style={{ position: 'relative', marginBottom: 32 }}>
                        <div style={{ position: 'absolute', inset: -12, borderRadius: '50%', border: '1px solid rgba(196,167,125,0.15)', animation: 'pulseRing 3s ease-in-out infinite' }} />
                        <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(196,167,125,0.08)', border: '1px solid rgba(196,167,125,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="rgba(196,167,125,0.7)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M12 8v4M12 16h.01" /></svg>
                        </div>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 16px', borderRadius: 1, border: '1px solid rgba(196,167,125,0.2)', background: 'rgba(196,167,125,0.05)', marginBottom: 24 }}>
                        <div style={{ width: 4, height: 4, borderRadius: '50%', background: '#C4A77D' }} />
                        <span style={{ fontFamily: S.font, fontSize: 9, fontWeight: 700, letterSpacing: '0.25em', color: '#C4A77D', textTransform: 'uppercase' }}>Classified Access</span>
                    </div>
                    <h1 style={{ fontFamily: S.serif, fontSize: 30, fontWeight: 400, color: '#F8FAFC', margin: '0 0 12px' }}>Restricted Area</h1>
                    <div style={{ width: 40, height: 1, background: 'linear-gradient(90deg, transparent, rgba(196,167,125,0.4), transparent)', marginBottom: 16 }} />
                    <p style={{ fontFamily: S.font, fontSize: 13, color: 'rgba(248,250,252,0.4)', lineHeight: 1.7, margin: '0 0 32px' }}>
                        This console is reserved for authorized administrators.
                        {!user && <span style={{ display: 'block', marginTop: 8, color: 'rgba(248,250,252,0.25)' }}>Authenticate with your institutional credentials to proceed.</span>}
                        {user && !isAdmin && <span style={{ display: 'block', marginTop: 8, color: 'rgba(248,250,252,0.25)' }}>Your account does not have administrative privileges.</span>}
                    </p>
                    {!user && (
                        <button onClick={signInWithGoogle} style={{ fontFamily: S.font, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#F8FAFC', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 2, padding: '10px 28px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                            Sign In with Google
                        </button>
                    )}
                    <a href="/" style={{ fontFamily: S.font, fontSize: 11, color: 'rgba(248,250,252,0.2)', textDecoration: 'none', marginTop: !user ? 20 : 0 }}>← Return to Platform</a>
                </div>
                <style>{`@keyframes pulseRing { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.15); opacity: 0.4; } }`}</style>
            </div>
        );
    }

    const spaceProfileCount = spaceProfilesList.length;
    const spaceProfileCodes = spaceProfilesList.map((p: any) => p.identity.iso_alpha3).join(' ');

    const statCards = [
        { label: 'Countries in DB', value: dossierCount, Icon: Globe, note: `${dossierCount} curated profiles`, color: S.accent },
        { label: 'Space Profiles', value: spaceProfileCount, Icon: Rocket, note: spaceProfileCodes, color: S.green },
        { label: 'RSS Feeds Configured', value: REAL_NEWS_SOURCES.length, Icon: Rss, note: `${REAL_NEWS_SOURCES.filter(f => f.tier.includes('Tier 1')).length} Tier 1, ${REAL_NEWS_SOURCES.filter(f => f.tier.includes('Tier 2')).length} Tier 2`, color: S.gold },
        { label: 'Audit Report', value: report ? 'Available' : 'Not run', Icon: SearchIcon, note: report ? 'Last report saved on disk' : 'Run audit from Data Tools tab', color: report ? S.green : S.muted },
    ];

    // Data freshness — honest about what is static vs live
    const freshnessData = [
        { category: 'Space Profile Budgets', status: 'current' as const, lastUpdate: 'Static (code-embedded)', detail: `All ${spaceProfileCount} profiles with multi-year budget series` },
        { category: 'Launch Data (2025)', status: 'current' as const, lastUpdate: 'Static (code-embedded)', detail: 'Per-profile launch series, sourced from Launch Library / SpaceflightNow' },
        { category: 'Country Dossiers', status: 'current' as const, lastUpdate: 'Static (code-embedded)', detail: `${dossierCount} countries across curated dossier files` },
        { category: 'News Feeds', status: 'current' as const, lastUpdate: 'Live (RSS)', detail: `${REAL_NEWS_SOURCES.length} feeds, auto-refreshed every 5-10 min` },
    ];

    return (
        <div style={{ flex: 1, overflow: 'auto', background: S.bg }}>
            {/* Header */}
            <div style={{ padding: `28px ${px} 0`, borderBottom: `1px solid ${S.border}`, background: S.card }}>
                <div style={{ display: 'flex', alignItems: isMobile ? 'flex-start' : 'center', justifyContent: 'space-between', marginBottom: 20, flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 12 : 0 }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                            <div style={{ width: 8, height: 8, borderRadius: '50%', background: S.gold }} />
                            <span style={{ fontFamily: S.font, fontSize: 10, fontWeight: 600, letterSpacing: '0.2em', color: S.gold, textTransform: 'uppercase' }}>Admin Console</span>
                        </div>
                        <h1 style={{ fontFamily: S.serif, fontSize: isMobile ? 22 : 28, fontWeight: 500, color: S.navy, margin: 0 }}>Mission Control</h1>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {user.photoURL && <img src={user.photoURL} alt="" style={{ width: 32, height: 32, borderRadius: '50%', border: `2px solid ${S.border}` }} />}
                        <div>
                            <span style={{ fontFamily: S.font, fontSize: 12, color: S.navy, display: 'block' }}>{user.displayName}</span>
                            <span style={{ fontFamily: S.font, fontSize: 10, color: S.muted }}>{user.email}</span>
                        </div>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: 0, marginBottom: -1, overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                    {tabDefs.map(tab => {
                        const active = activeTab === tab.key;
                        return (
                            <button key={tab.key} onClick={() => setActiveTab(tab.key)} style={{
                                fontFamily: S.font, fontSize: 12, fontWeight: active ? 600 : 400,
                                letterSpacing: '0.03em', padding: isMobile ? '10px 14px' : '10px 20px',
                                color: active ? S.navy : S.muted,
                                borderWidth: '0 0 2px 0', borderStyle: 'solid',
                                borderColor: active ? S.gold : 'transparent',
                                cursor: 'pointer', background: 'none', transition: 'all 200ms',
                                display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap',
                            }}>
                                <tab.Icon size={14} strokeWidth={active ? 2 : 1.5} />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div style={{ padding: `28px ${px}` }}>

                {/* ════ DASHBOARD ════ */}
                {activeTab === 'dashboard' && (
                    <div>
                        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: 16, marginBottom: 28 }}>
                            {statCards.map((s, i) => (
                                <div key={i} style={{ ...cardStyle, marginBottom: 0 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                        <div>
                                            <p style={{ fontFamily: S.font, fontSize: 11, fontWeight: 600, color: S.muted, letterSpacing: '0.06em', textTransform: 'uppercase', margin: '0 0 8px' }}>{s.label}</p>
                                            <p style={{ fontFamily: S.serif, fontSize: 26, fontWeight: 500, color: S.navy, margin: '0 0 4px' }}>{s.value}</p>
                                            <span style={{ fontFamily: S.font, fontSize: 11, color: s.color }}>{s.note}</span>
                                        </div>
                                        <div style={{ width: 36, height: 36, borderRadius: '50%', background: `${s.color}10`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                            <s.Icon size={18} color={s.color} strokeWidth={1.5} />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div style={cardStyle}>
                            <h3 style={{ fontFamily: S.serif, fontSize: 18, color: S.navy, margin: '0 0 16px' }}>Data Freshness Monitor</h3>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: S.font, fontSize: 13 }}>
                                <thead>
                                    <tr style={{ borderBottom: `2px solid ${S.border}` }}>
                                        {['Category', 'Status', 'Last Update', 'Detail'].map(h => (
                                            <th key={h} style={{ textAlign: 'left', padding: '10px 12px', color: S.muted, fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {freshnessData.map((f, i) => (
                                        <tr key={i} style={{ borderBottom: `1px solid ${S.border}` }}>
                                            <td style={{ padding: '12px', fontWeight: 500, color: S.navy }}>{f.category}</td>
                                            <td style={{ padding: '12px' }}>
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 12px', borderRadius: 10, fontSize: 11, fontWeight: 600, background: 'rgba(16,185,129,0.1)', color: S.green }}>
                                                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                                                    Current
                                                </span>
                                            </td>
                                            <td style={{ padding: '12px', color: S.muted }}>{f.lastUpdate}</td>
                                            <td style={{ padding: '12px', color: S.muted, fontSize: 12 }}>{f.detail}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {/* System Health Widget */}
                        <div style={cardStyle}>
                            <h3 style={{ fontFamily: S.serif, fontSize: 18, color: S.navy, margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
                                <Activity size={18} color={S.gold} strokeWidth={1.5} />
                                System Health
                            </h3>
                            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: 16 }}>
                                {/* DeepL */}
                                <div style={{ padding: '16px 20px', border: `1px solid ${S.border}`, borderRadius: 2 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                                        <FileText size={14} color={S.accent} strokeWidth={1.5} />
                                        <span style={{ fontFamily: S.font, fontSize: 12, fontWeight: 600, color: S.navy }}>DeepL Translation</span>
                                    </div>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 10, background: 'rgba(16,185,129,0.1)', color: S.green }}>
                                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                                        Configured
                                    </span>
                                    <p style={{ fontFamily: S.font, fontSize: 11, color: S.muted, margin: '8px 0 0' }}>500K chars/month free tier</p>
                                </div>
                                {/* Firebase */}
                                <div style={{ padding: '16px 20px', border: `1px solid ${S.border}`, borderRadius: 2 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                                        <Shield size={14} color={S.green} strokeWidth={1.5} />
                                        <span style={{ fontFamily: S.font, fontSize: 12, fontWeight: 600, color: S.navy }}>Firebase Auth</span>
                                    </div>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 10, background: 'rgba(16,185,129,0.1)', color: S.green }}>
                                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                                        Connected
                                    </span>
                                    <p style={{ fontFamily: S.font, fontSize: 11, color: S.muted, margin: '8px 0 0' }}>{firebaseUsers.length} registered users</p>
                                </div>
                                {/* RSS */}
                                <div style={{ padding: '16px 20px', border: `1px solid ${S.border}`, borderRadius: 2 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                                        <Rss size={14} color={S.gold} strokeWidth={1.5} />
                                        <span style={{ fontFamily: S.font, fontSize: 12, fontWeight: 600, color: S.navy }}>RSS Feeds</span>
                                    </div>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 10, background: 'rgba(16,185,129,0.1)', color: S.green }}>
                                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
                                        {REAL_NEWS_SOURCES.length} Active
                                    </span>
                                    <p style={{ fontFamily: S.font, fontSize: 11, color: S.muted, margin: '8px 0 0' }}>Auto-refreshed every 5-10 min</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ════ DATA TOOLS ════ */}
                {activeTab === 'tools' && (
                    <div>
                        {statusMessage && (
                            <div style={{ marginBottom: 20, padding: '12px 20px', background: auditStatus === 'error' || updateStatus === 'error' ? '#FEF2F2' : auditStatus === 'done' || updateStatus === 'done' ? '#F0FDF4' : '#F8FAFC', border: `1px solid ${auditStatus === 'error' || updateStatus === 'error' ? '#FCA5A5' : auditStatus === 'done' || updateStatus === 'done' ? '#86EFAC' : '#E2E8F0'}`, borderRadius: 2 }}>
                                <span style={{ fontFamily: S.font, fontSize: 13, fontWeight: 500, color: S.navy }}>{statusMessage}</span>
                            </div>
                        )}

                        {/* Audit Configuration Card */}
                        <div style={cardStyle}>
                            <h3 style={{ fontFamily: S.serif, fontSize: 18, color: S.navy, margin: '0 0 20px' }}>Data Audit Configuration</h3>

                            {/* Audit Type Toggle */}
                            <div style={{ marginBottom: 24 }}>
                                <p style={{ fontFamily: S.font, fontSize: 11, fontWeight: 600, color: S.muted, letterSpacing: '0.06em', textTransform: 'uppercase', margin: '0 0 10px' }}>Audit Type</p>
                                <div style={{ display: 'flex', gap: 0, border: `1px solid ${S.border}`, borderRadius: 2, overflow: 'hidden', width: 'fit-content' }}>
                                    {([
                                        { key: 'communication' as const, label: 'Communication Platform', icon: '📡' },
                                        { key: 'space_environment' as const, label: 'Space Environment', icon: '🛰️' },
                                    ]).map(t => (
                                        <button key={t.key} onClick={() => setAuditType(t.key)} style={{
                                            fontFamily: S.font, fontSize: 12, fontWeight: auditType === t.key ? 600 : 400,
                                            padding: '10px 20px', border: 'none', cursor: 'pointer',
                                            background: auditType === t.key ? S.navy : 'transparent',
                                            color: auditType === t.key ? '#fff' : S.muted,
                                            transition: 'all 200ms', display: 'flex', alignItems: 'center', gap: 8,
                                        }}>
                                            <span>{t.icon}</span> {t.label}
                                        </button>
                                    ))}
                                </div>
                                <p style={{ fontFamily: S.font, fontSize: 11, color: S.muted, margin: '8px 0 0' }}>
                                    {auditType === 'communication' ? 'Verifies demographics, media freedom, internet access, trust metrics' : 'Verifies space agencies, budgets, satellites, capabilities, missions'}
                                </p>
                            </div>

                            {/* Region Presets */}
                            <div style={{ marginBottom: 20 }}>
                                <p style={{ fontFamily: S.font, fontSize: 11, fontWeight: 600, color: S.muted, letterSpacing: '0.06em', textTransform: 'uppercase', margin: '0 0 10px' }}>Quick Select</p>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                    {([
                                        { label: 'G7', codes: ['USA', 'GBR', 'FRA', 'DEU', 'ITA', 'CAN', 'JPN'] },
                                        { label: 'Europe (Top)', codes: ['GBR', 'FRA', 'DEU', 'ITA', 'ESP', 'NLD', 'CHE', 'SWE', 'NOR', 'POL'] },
                                        { label: 'Asia-Pacific', codes: ['CHN', 'JPN', 'KOR', 'IND', 'AUS', 'IDN', 'THA', 'VNM'] },
                                        { label: 'Americas', codes: ['USA', 'CAN', 'BRA', 'MEX', 'ARG', 'COL', 'CHL'] },
                                        { label: 'Middle East', codes: ['SAU', 'ARE', 'ISR', 'TUR', 'IRN', 'EGY'] },
                                        { label: 'Africa', codes: ['NGA', 'ZAF', 'KEN', 'ETH', 'GHA', 'MAR'] },
                                        { label: 'BRICS', codes: ['BRA', 'RUS', 'IND', 'CHN', 'ZAF'] },
                                        { label: 'Space Powers', codes: ['USA', 'RUS', 'CHN', 'JPN', 'IND', 'FRA', 'GBR', 'DEU', 'ISR', 'KOR'] },
                                    ]).map(preset => (
                                        <button key={preset.label} onClick={() => setSelectedCountries(preset.codes.slice(0, 10))} style={{
                                            fontFamily: S.font, fontSize: 11, fontWeight: 500, padding: '5px 12px',
                                            borderRadius: 2, border: `1px solid ${S.border}`, background: 'transparent',
                                            color: S.navy, cursor: 'pointer', transition: 'all 150ms',
                                        }}
                                        onMouseEnter={e => { e.currentTarget.style.background = S.navy; e.currentTarget.style.color = '#fff'; }}
                                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = S.navy; }}
                                        >
                                            {preset.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Country Search + Add */}
                            <div style={{ marginBottom: 16 }}>
                                <p style={{ fontFamily: S.font, fontSize: 11, fontWeight: 600, color: S.muted, letterSpacing: '0.06em', textTransform: 'uppercase', margin: '0 0 10px' }}>Add Country (ISO3 code)</p>
                                <div style={{ display: 'flex', gap: 8 }}>
                                    <input
                                        type="text"
                                        value={countrySearch}
                                        onChange={e => setCountrySearch(e.target.value.toUpperCase().slice(0, 3))}
                                        onKeyDown={e => {
                                            if (e.key === 'Enter' && countrySearch.length === 3 && selectedCountries.length < 10 && !selectedCountries.includes(countrySearch)) {
                                                setSelectedCountries([...selectedCountries, countrySearch]);
                                                setCountrySearch('');
                                            }
                                        }}
                                        placeholder="e.g. ESP, ITA, POL"
                                        style={{
                                            fontFamily: S.font, fontSize: 13, padding: '8px 14px', border: `1px solid ${S.border}`,
                                            borderRadius: 2, width: 180, outline: 'none', color: S.navy,
                                        }}
                                    />
                                    <button onClick={() => {
                                        if (countrySearch.length === 3 && selectedCountries.length < 10 && !selectedCountries.includes(countrySearch)) {
                                            setSelectedCountries([...selectedCountries, countrySearch]);
                                            setCountrySearch('');
                                        }
                                    }} style={{
                                        fontFamily: S.font, fontSize: 11, fontWeight: 600, padding: '8px 16px',
                                        borderRadius: 2, border: `1px solid ${S.border}`, background: 'transparent',
                                        color: S.navy, cursor: 'pointer',
                                    }}>
                                        + Add
                                    </button>
                                    <button onClick={() => setSelectedCountries([])} style={{
                                        fontFamily: S.font, fontSize: 11, fontWeight: 500, padding: '8px 16px',
                                        borderRadius: 2, border: `1px solid ${S.border}`, background: 'transparent',
                                        color: S.muted, cursor: 'pointer',
                                    }}>
                                        Clear All
                                    </button>
                                </div>
                            </div>

                            {/* Selected Countries Chips */}
                            <div style={{ marginBottom: 24 }}>
                                <p style={{ fontFamily: S.font, fontSize: 11, fontWeight: 600, color: S.muted, letterSpacing: '0.06em', textTransform: 'uppercase', margin: '0 0 10px' }}>
                                    Selected Countries ({selectedCountries.length}/10)
                                </p>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, minHeight: 36 }}>
                                    {selectedCountries.length === 0 && (
                                        <span style={{ fontFamily: S.font, fontSize: 12, color: S.muted, fontStyle: 'italic', padding: '6px 0' }}>No countries selected. Use presets above or type an ISO3 code.</span>
                                    )}
                                    {selectedCountries.map(c => (
                                        <span key={c} style={{
                                            fontFamily: S.font, fontSize: 12, fontWeight: 600, padding: '5px 10px',
                                            borderRadius: 2, background: 'rgba(10,25,47,0.06)', color: S.navy,
                                            display: 'inline-flex', alignItems: 'center', gap: 6, letterSpacing: '0.04em',
                                        }}>
                                            {c}
                                            <button onClick={() => setSelectedCountries(selectedCountries.filter(x => x !== c))} style={{
                                                background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                                                color: S.muted, fontSize: 14, lineHeight: 1, fontWeight: 400,
                                            }}>×</button>
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {/* Run Audit Button */}
                            <button onClick={runAudit} disabled={auditStatus === 'running' || selectedCountries.length === 0} style={{
                                fontFamily: S.font, fontSize: 12, fontWeight: 600, letterSpacing: '0.06em',
                                textTransform: 'uppercase', color: '#fff',
                                background: auditStatus === 'running' ? S.muted : selectedCountries.length === 0 ? '#94A3B8' : S.navy,
                                border: 'none', borderRadius: 2, padding: '12px 28px',
                                cursor: auditStatus === 'running' || selectedCountries.length === 0 ? 'not-allowed' : 'pointer',
                                display: 'flex', alignItems: 'center', gap: 8,
                            }}>
                                {auditStatus === 'running' && <div style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', animation: 'spin 0.8s linear infinite' }} />}
                                {auditStatus === 'running' ? 'Auditing...' : `Run ${auditType === 'space_environment' ? 'Space' : 'Comms'} Audit (${selectedCountries.length} countries)`}
                            </button>

                            {auditOutput && <pre style={{ marginTop: 14, padding: 14, background: '#F1F5F9', borderRadius: 2, fontFamily: 'monospace', fontSize: 11, color: '#334155', overflow: 'auto', maxHeight: 400, whiteSpace: 'pre-wrap' }}>{auditOutput}</pre>}
                        </div>

                        {/* Update Card */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 20 }}>
                            <div style={cardStyle}>
                                <h3 style={{ fontFamily: S.serif, fontSize: 18, color: S.navy, margin: '0 0 8px' }}>Apply Updates</h3>
                                <p style={{ fontFamily: S.font, fontSize: 13, color: S.muted, margin: '0 0 20px', lineHeight: 1.6 }}>Read the latest audit report and apply corrections to dossier files. This must be run locally.</p>
                                <button onClick={runUpdate} disabled={updateStatus === 'running' || !report} style={{ fontFamily: S.font, fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#fff', background: updateStatus === 'running' ? S.muted : !report ? '#94A3B8' : '#B8860B', border: 'none', borderRadius: 2, padding: '12px 24px', cursor: updateStatus === 'running' || !report ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                                    {updateStatus === 'running' && <div style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', animation: 'spin 0.8s linear infinite' }} />}
                                    {updateStatus === 'running' ? 'Applying...' : !report ? 'Run Audit First' : 'Apply Updates'}
                                </button>
                                {updateOutput && <pre style={{ marginTop: 14, padding: 14, background: '#F1F5F9', borderRadius: 2, fontFamily: 'monospace', fontSize: 11, color: '#334155', overflow: 'auto', maxHeight: 180, whiteSpace: 'pre-wrap' }}>{updateOutput}</pre>}
                            </div>
                        </div>
                        {report && (
                            <div style={cardStyle}>
                                <h3 style={{ fontFamily: S.serif, fontSize: 18, color: S.navy, margin: '0 0 14px' }}>Latest Audit Report</h3>
                                <pre style={{ fontFamily: 'monospace', fontSize: 12, color: '#334155', lineHeight: 1.6, whiteSpace: 'pre-wrap', maxHeight: 400, overflow: 'auto', padding: 18, background: '#F8FAFC', borderRadius: 2, border: `1px solid ${S.border}` }}>{report}</pre>
                            </div>
                        )}
                    </div>
                )}

                {/* ════ NEWS SOURCES ════ */}
                {activeTab === 'news' && (
                    <div>
                        <div style={{ ...cardStyle, padding: '16px 28px', display: 'flex', alignItems: 'center', gap: 10 }}>
                            <Info size={14} color={S.accent} strokeWidth={1.5} />
                            <p style={{ fontFamily: S.font, fontSize: 12, color: S.accent, margin: 0 }}>
                                These are the actual RSS feeds configured in <code style={{ fontSize: 11 }}>/api/space-news/route.ts</code>. The API fetches the first 8 + Google News on each request, with 5-10 min cache.
                            </p>
                        </div>
                        <div style={cardStyle}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                                <h3 style={{ fontFamily: S.serif, fontSize: 18, color: S.navy, margin: 0 }}>
                                    Configured RSS Feeds ({REAL_NEWS_SOURCES.length})
                                </h3>
                                <button onClick={checkAllFeeds} disabled={checkingFeeds} style={{ fontFamily: S.font, fontSize: 11, fontWeight: 600, padding: '6px 16px', borderRadius: 2, border: `1px solid ${S.border}`, background: 'transparent', color: S.navy, cursor: checkingFeeds ? 'wait' : 'pointer' }}>
                                    {checkingFeeds ? 'Checking...' : 'Check Feed Health'}
                                </button>
                            </div>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: S.font, fontSize: 13 }}>
                                <thead>
                                    <tr style={{ borderBottom: `2px solid ${S.border}` }}>
                                        {['Source', 'Tier', 'Feed URL', 'Status'].map(h => (
                                            <th key={h} style={{ textAlign: 'left', padding: '10px 12px', color: S.muted, fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {REAL_NEWS_SOURCES.map((f, i) => {
                                        const status = feedStatuses[f.url];
                                        return (
                                            <tr key={i} style={{ borderBottom: `1px solid ${S.border}` }}>
                                                <td style={{ padding: '12px', fontWeight: 500, color: S.navy }}>{f.name}</td>
                                                <td style={{ padding: '12px' }}>
                                                    <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 10, background: f.tier.includes('Tier 1') ? 'rgba(196,167,125,0.1)' : f.tier.includes('Tier 2') ? 'rgba(59,130,246,0.1)' : 'rgba(100,116,139,0.08)', color: f.tier.includes('Tier 1') ? S.gold : f.tier.includes('Tier 2') ? S.accent : S.muted }}>
                                                        {f.tier.split(':')[0]}
                                                    </span>
                                                </td>
                                                <td style={{ padding: '12px', color: S.muted, fontSize: 11, maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    <a href={f.url} target="_blank" rel="noopener" style={{ color: S.muted, textDecoration: 'none' }}>{f.url}</a>
                                                </td>
                                                <td style={{ padding: '12px' }}>
                                                    {status ? (
                                                        <span style={{ fontSize: 11, color: status.status === 'ok' ? S.green : status.status === 'warning' ? S.orange : status.status === 'error' ? S.red : S.muted }}>
                                                            {status.status === 'ok' ? '● OK' : status.status === 'warning' ? '● Warning' : status.status === 'error' ? '● Error' : '● Unknown'}
                                                            {status.detail ? ` — ${status.detail}` : ''}
                                                            <span style={{ color: S.muted }}> ({status.checkedAt})</span>
                                                        </span>
                                                    ) : (
                                                        <span style={{ fontSize: 11, color: S.muted }}>{checkingFeeds ? 'Pending...' : 'Not checked'}</span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* ════ USERS ════ */}
                {activeTab === 'users' && (
                    <div>
                        <div style={cardStyle}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                                <h3 style={{ fontFamily: S.serif, fontSize: 18, color: S.navy, margin: 0 }}>Firebase Users ({firebaseUsers.length})</h3>
                                <button onClick={fetchUsers} disabled={usersLoading} style={{ fontFamily: S.font, fontSize: 11, fontWeight: 600, padding: '6px 16px', borderRadius: 2, border: `1px solid ${S.border}`, background: 'transparent', color: S.navy, cursor: usersLoading ? 'wait' : 'pointer' }}>
                                    {usersLoading ? 'Loading...' : 'Refresh'}
                                </button>
                            </div>
                            {usersError && (
                                <div style={{ padding: '12px 16px', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 2, marginBottom: 16 }}>
                                    <p style={{ fontFamily: S.font, fontSize: 12, color: S.red, margin: '0 0 4px', fontWeight: 600 }}>Firebase Admin SDK Error</p>
                                    <p style={{ fontFamily: 'monospace', fontSize: 11, color: '#7F1D1D', margin: '0 0 8px' }}>{usersError}</p>
                                    <p style={{ fontFamily: S.font, fontSize: 11, color: S.muted, margin: 0 }}>Set these env variables: <code>FIREBASE_ADMIN_PROJECT_ID</code>, <code>FIREBASE_ADMIN_CLIENT_EMAIL</code>, <code>FIREBASE_ADMIN_PRIVATE_KEY</code></p>
                                </div>
                            )}
                            {firebaseUsers.length > 0 ? (
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: S.font, fontSize: 13 }}>
                                    <thead>
                                        <tr style={{ borderBottom: `2px solid ${S.border}` }}>
                                            {['User', 'Email', 'Created', 'Last Sign-in', 'Verified', 'Status'].map(h => (
                                                <th key={h} style={{ textAlign: 'left', padding: '10px 12px', color: S.muted, fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {firebaseUsers.map(u => (
                                            <tr key={u.uid} style={{ borderBottom: `1px solid ${S.border}` }}>
                                                <td style={{ padding: '12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                                                    {u.photoURL ? <img src={u.photoURL} alt="" style={{ width: 24, height: 24, borderRadius: '50%' }} /> : <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 600, color: S.muted }}>{(u.displayName || u.email || '?')[0]}</div>}
                                                    <span style={{ fontWeight: 500, color: S.navy }}>{u.displayName || '—'}</span>
                                                </td>
                                                <td style={{ padding: '12px', color: S.muted, fontSize: 12 }}>{u.email || '—'}</td>
                                                <td style={{ padding: '12px', color: S.muted, fontSize: 11 }}>{u.creationTime ? new Date(u.creationTime).toLocaleDateString() : '—'}</td>
                                                <td style={{ padding: '12px', color: S.muted, fontSize: 11 }}>{u.lastSignInTime ? new Date(u.lastSignInTime).toLocaleDateString() : '—'}</td>
                                                <td style={{ padding: '12px' }}>
                                                    <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 10, background: u.emailVerified ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)', color: u.emailVerified ? S.green : S.orange }}>
                                                        {u.emailVerified ? 'Verified' : 'Unverified'}
                                                    </span>
                                                </td>
                                                <td style={{ padding: '12px' }}>
                                                    <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 10, background: u.disabled ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)', color: u.disabled ? S.red : S.green }}>
                                                        {u.disabled ? 'Disabled' : 'Active'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : !usersError && !usersLoading ? (
                                <p style={{ fontFamily: S.font, fontSize: 13, color: S.muted, textAlign: 'center', padding: 20 }}>No users found.</p>
                            ) : null}
                        </div>
                        {/* Current session fallback */}
                        <div style={cardStyle}>
                            <h3 style={{ fontFamily: S.serif, fontSize: 16, color: S.navy, margin: '0 0 12px' }}>Current Admin Session</h3>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 16, border: `1px solid ${S.border}`, borderRadius: 2 }}>
                                {user.photoURL && <img src={user.photoURL} alt="" style={{ width: 44, height: 44, borderRadius: '50%', border: `2px solid ${S.gold}` }} />}
                                <div>
                                    <p style={{ fontFamily: S.font, fontSize: 14, fontWeight: 600, color: S.navy, margin: '0 0 2px' }}>{user.displayName}</p>
                                    <p style={{ fontFamily: S.font, fontSize: 12, color: S.muted, margin: '0 0 4px' }}>{user.email}</p>
                                    <div style={{ display: 'flex', gap: 6 }}>
                                        <span style={{ padding: '2px 8px', borderRadius: 10, fontSize: 9, fontWeight: 600, background: 'rgba(196,167,125,0.15)', color: S.gold }}>Admin</span>
                                        <span style={{ padding: '2px 8px', borderRadius: 10, fontSize: 9, fontWeight: 600, background: 'rgba(16,185,129,0.1)', color: S.green }}>Google OAuth</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ════ ANALYTICS ════ */}
                {activeTab === 'analytics' && (
                    <div>
                        {/* GA4 Integration Status */}
                        <div style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <p style={{ fontFamily: S.font, fontSize: 14, fontWeight: 600, color: S.navy, margin: '0 0 4px' }}>Google Analytics 4</p>
                                <p style={{ fontFamily: S.font, fontSize: 12, color: S.muted, margin: 0 }}>
                                    {gaConfigured
                                        ? `Active — Measurement ID: ${process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID}`
                                        : 'Not configured. Set NEXT_PUBLIC_GA_MEASUREMENT_ID in your .env file to enable.'}
                                </p>
                            </div>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 14px', borderRadius: 10, fontSize: 11, fontWeight: 600, background: gaConfigured ? 'rgba(16,185,129,0.1)' : 'rgba(100,116,139,0.1)', color: gaConfigured ? S.green : S.muted }}>
                                <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'currentColor' }} />
                                {gaConfigured ? 'Connected' : 'Not Connected'}
                            </span>
                        </div>
                        {!gaConfigured && (
                            <div style={{ ...cardStyle, background: '#FFFBEB', borderColor: '#FDE68A' }}>
                                <p style={{ fontFamily: S.font, fontSize: 13, fontWeight: 600, color: '#92400E', margin: '0 0 8px' }}>How to enable Google Analytics:</p>
                                <ol style={{ fontFamily: S.font, fontSize: 12, color: '#78350F', margin: 0, paddingLeft: 20, lineHeight: 2 }}>
                                    <li>Go to <a href="https://analytics.google.com" target="_blank" rel="noopener" style={{ color: S.accent }}>analytics.google.com</a> and create a GA4 property</li>
                                    <li>Copy your Measurement ID (e.g., <code>G-XXXXXXXXXX</code>)</li>
                                    <li>Add to your <code>.env</code>: <code>NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX</code></li>
                                    <li>Restart the dev server</li>
                                </ol>
                            </div>
                        )}
                        {gaConfigured && (
                            <div style={cardStyle}>
                                <h3 style={{ fontFamily: S.serif, fontSize: 18, color: S.navy, margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <TrendingUp size={18} color={S.gold} strokeWidth={1.5} />
                                    View Analytics
                                </h3>
                                <p style={{ fontFamily: S.font, fontSize: 13, color: S.muted, margin: '0 0 16px', lineHeight: 1.6 }}>
                                    Real visitor data, traffic sources, geographic distribution, and engagement metrics are available in your Google Analytics dashboard.
                                </p>
                                <a href="https://analytics.google.com" target="_blank" rel="noopener" style={{
                                    fontFamily: S.font, fontSize: 11, fontWeight: 600, letterSpacing: '0.06em',
                                    textTransform: 'uppercase', color: '#fff', background: S.navy,
                                    border: 'none', borderRadius: 2, padding: '10px 24px',
                                    textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8,
                                }}>
                                    <TrendingUp size={13} strokeWidth={2} />
                                    Open Google Analytics
                                </a>
                            </div>
                        )}
                    </div>
                )}

                {/* ════ COMMUNITY MODERATION ════ */}
                {activeTab === 'community' && (
                    <div>
                        <div style={{ display: 'flex', gap: 8, marginBottom: 20, borderBottom: `1px solid ${S.border}`, paddingBottom: 0 }}>
                            {(['contributions', 'blog'] as const).map(key => {
                                const labels = { contributions: `Intel Queue (${contributions.length})`, blog: `Blog Management (${blogPosts.length})` };
                                const active = communityTab === key;
                                return (
                                    <button key={key} onClick={() => setCommunityTab(key)} style={{ fontFamily: S.font, fontSize: 12, fontWeight: active ? 600 : 400, padding: '8px 16px', background: 'none', border: 'none', borderBottom: `2px solid ${active ? S.gold : 'transparent'}`, color: active ? S.navy : S.muted, cursor: 'pointer', marginBottom: -1 }}>
                                        {labels[key]}
                                    </button>
                                );
                            })}
                            <button onClick={loadCommunity} style={{ marginLeft: 'auto', fontFamily: S.font, fontSize: 11, padding: '6px 14px', borderRadius: 2, border: `1px solid ${S.border}`, background: 'transparent', color: S.muted, cursor: 'pointer' }}>↻ Refresh</button>
                        </div>

                        {/* Intelligence Reports */}
                        {communityTab === 'contributions' && (
                            <div style={cardStyle}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                                    <h3 style={{ fontFamily: S.serif, fontSize: 18, color: S.navy, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <Radio size={18} color={S.accent} strokeWidth={1.5} />
                                        Community Intelligence Queue ({contributions.length})
                                    </h3>
                                    <button onClick={handleDownloadContributions} disabled={contributions.length === 0} style={{ fontFamily: S.font, fontSize: 11, fontWeight: 600, padding: '6px 14px', borderRadius: 2, border: `1px solid ${S.border}`, background: contributions.length === 0 ? '#F1F5F9' : 'transparent', color: contributions.length === 0 ? S.muted : S.navy, cursor: contributions.length === 0 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                                        <FileText size={14} /> Download JSON
                                    </button>
                                </div>
                                {contributions.length === 0 ? (
                                    <div style={{ padding: 40, textAlign: 'center', background: '#F8FAFC', borderRadius: 6, border: `1px dashed ${S.border}` }}>
                                        <Shield size={24} color={S.muted} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
                                        <p style={{ fontFamily: S.font, fontSize: 13, color: S.muted, margin: 0 }}>The intelligence queue is clear.</p>
                                    </div>
                                ) : contributions.map(c => (
                                    <div key={c.id} style={{ position: 'relative', padding: 0, border: `1px solid ${S.border}`, borderRadius: 6, marginBottom: 16, overflow: 'hidden', background: '#fff' }}>
                                        <div style={{ padding: '12px 16px', background: S.navy, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                <Globe size={14} color={S.gold} />
                                                <span style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 600, color: '#fff', letterSpacing: '0.05em' }}>{'SIGINT // '}{c.isoTarget}{' // '}{c.category.toUpperCase().replace('_', ' ')}</span>
                                            </div>
                                            <span style={{ fontFamily: 'monospace', fontSize: 10, color: 'rgba(255,255,255,0.6)' }}>{(c as any).createdAt?.seconds ? new Date((c as any).createdAt.seconds * 1000).toISOString() : 'JUST NOW'}</span>
                                        </div>
                                        <div style={{ padding: '20px 24px', position: 'relative' }}>
                                            <h4 style={{ fontFamily: S.font, fontSize: 15, fontWeight: 700, color: S.navy, margin: '0 0 12px' }}>{c.title}</h4>
                                            <div style={{ position: 'absolute', top: 20, right: 24, fontSize: 40, color: '#F1F5F9', fontFamily: S.serif, lineHeight: 0.5 }}>&ldquo;</div>
                                            <p style={{ fontFamily: S.font, fontSize: 14, color: S.navy, margin: '0 0 20px', lineHeight: 1.7, position: 'relative', zIndex: 1, whiteSpace: 'pre-wrap' }}>{c.body}</p>
                                            
                                            {c.sourceUrl && (
                                                <div style={{ padding: '12px', background: '#F8FAFC', border: `1px dashed ${S.border}`, borderRadius: 4, display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16 }}>
                                                    <ExternalLink size={14} color={S.accent} />
                                                    <span style={{ fontFamily: S.font, fontSize: 11, fontWeight: 600, color: S.muted }}>EVIDENCE URL:</span>
                                                    <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ fontFamily: S.font, fontSize: 12, color: S.accent, textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.sourceUrl}</a>
                                                </div>
                                            )}

                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: '#F8F7F5', borderRadius: 4, width: 'fit-content' }}>
                                                <UserCircle size={14} color={S.muted} />
                                                <span style={{ fontFamily: S.font, fontSize: 11, fontWeight: 600, color: S.navy }}>{c.authorName}</span>
                                                <span style={{ fontFamily: S.font, fontSize: 11, color: S.muted }}>· Target: {c.countryName}</span>
                                            </div>
                                        </div>
                                        <div style={{ padding: '12px 16px', background: '#F8FAFC', borderTop: `1px solid ${S.border}`, display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
                                            <button onClick={async () => { await updateContributionStatus(c.id!, 'rejected'); loadCommunity(); }} style={{ fontFamily: S.font, fontSize: 12, fontWeight: 600, padding: '8px 20px', borderRadius: 4, border: `1px solid ${S.border}`, background: '#fff', color: S.red, cursor: 'pointer', transition: 'all 0.2s' }}><XCircle size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} /> Reject</button>
                                            <button onClick={async () => { await updateContributionStatus(c.id!, 'approved'); loadCommunity(); }} style={{ fontFamily: S.font, fontSize: 12, fontWeight: 600, padding: '8px 20px', borderRadius: 4, border: 'none', background: S.green, color: '#fff', cursor: 'pointer', transition: 'all 0.2s' }}><CheckCircle2 size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }}/> Approve Intel</button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Blog posts */}
                        {communityTab === 'blog' && (
                            <div style={cardStyle}>
                                <h3 style={{ fontFamily: S.serif, fontSize: 18, color: S.navy, margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <FileText size={18} color={S.gold} strokeWidth={1.5} />
                                    Blog Posts ({blogPosts.length})
                                </h3>
                                {blogPosts.length === 0 ? (
                                    <p style={{ fontFamily: S.font, fontSize: 13, color: S.muted, textAlign: 'center', padding: 20 }}>No posts yet.</p>
                                ) : blogPosts.map(p => (
                                    <div key={p.id} style={{ padding: '16px 18px', border: `1px solid ${S.border}`, borderRadius: 2, marginBottom: 10, borderLeft: `3px solid ${p.status === 'published' ? S.green : p.status === 'pending' ? S.gold : S.red}` }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                                            <span style={{ fontFamily: S.font, fontSize: 12, fontWeight: 700, color: S.navy }}>{p.authorName} · {p.authorCountry}</span>
                                            <span style={{ fontFamily: S.font, fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 10, background: p.status === 'published' ? 'rgba(16,185,129,0.1)' : p.status === 'pending' ? 'rgba(196,167,125,0.1)' : 'rgba(239,68,68,0.1)', color: p.status === 'published' ? S.green : p.status === 'pending' ? S.gold : S.red }}>{p.status}</span>
                                        </div>
                                        <p style={{ fontFamily: S.font, fontSize: 14, fontWeight: 600, color: S.navy, margin: '0 0 6px' }}>{p.title}</p>
                                        <p style={{ fontFamily: S.font, fontSize: 12, color: S.muted, margin: '0 0 12px' }}>{p.excerpt}</p>
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            <button onClick={async () => { if(confirm('Are you sure you want to delete this post?')) { await deleteBlogPost(p.id!); loadCommunity(); } }} style={{ fontFamily: S.font, fontSize: 11, fontWeight: 600, padding: '6px 14px', borderRadius: 2, border: 'none', background: S.red, color: '#fff', cursor: 'pointer' }}>✕ Delete Post</button>
                                            <a href={`/blog/${p.id}`} target="_blank" style={{ fontFamily: S.font, fontSize: 11, padding: '6px 14px', borderRadius: 2, border: `1px solid ${S.border}`, color: S.muted, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}><Eye size={12} strokeWidth={1.5}/>View</a>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                    </div>
                )}

                {/* ════ USER VIEW ════ */}
                {activeTab === 'user_view' && (
                    <div style={{ margin: '-28px -48px', minHeight: '60vh' }}>
                        <div style={{ padding: '12px 48px', background: 'rgba(59,130,246,0.05)', borderBottom: `1px solid rgba(59,130,246,0.15)`, display: 'flex', alignItems: 'center', gap: 8 }}>
                            <Eye size={14} color={S.accent} strokeWidth={1.5} />
                            <span style={{ fontFamily: S.font, fontSize: 12, color: S.accent }}>
                                Admin Preview — This is what a standard user sees at <strong>/profile</strong>
                            </span>
                        </div>
                        <UserPanel />
                    </div>
                )}
            </div>

            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
    );
}
