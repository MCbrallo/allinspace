'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { IntelCard, DetailOverlay } from './profile-viz';
import { fetchLaunches, type UpcomingLaunch } from '@/lib/launchesFeed';
import { fetchSatcatCountry, satcatProvenance, type SatcatEntry, type SatcatPayload } from '@/lib/satcatHelpers';
import { launchBelongsTo } from '@/lib/launchTerritories';
import { spaceTermsFor } from '@/lib/countrySpaceTerms';

/**
 * Activity tab · v4 card grid.
 *
 * The temporal / live lens of the dossier · launch cadence, the
 * on-orbit fleet seen as a launch-year history, recent coverage and an
 * overall tempo read. Mirrors CapabilityCardGrid: a 2×2 IntelCard
 * landing where each card opens a DetailOverlay with the full feed.
 *
 *   row 1 · Launch cadence (amber) │ On orbit now (sky)
 *   row 2 · Recent coverage (rose) │ Activity tempo (emerald)
 *
 * DEDUPE · the rich SATCAT browser (filters + globe plotting) lives in
 * the Industry tab. Here "On orbit now" is the TEMPORAL lens · a
 * launch-year histogram of the fleet, not a second browser.
 *
 * Each feed (launches / satcat / news) resolves independently · cards
 * flip from loading → present / empty on their own so a slow feed never
 * holds the others as skeletons.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface ActivityCardGridProps {
    d: any;
    iso3: string;
    name: string;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

type CardKind = 'launches' | 'orbit' | 'news';

interface NewsArticle {
    title: string;
    url: string;
    source: string;
    published_at: string;
    image_url?: string;
    importance_tier?: 'major' | 'standard';
}

const fmtN = (n: number) => n.toLocaleString('en-US');

function fmtLaunchDate(net: string): string {
    if (!net) return 'TBD';
    const dd = new Date(net);
    if (isNaN(dd.getTime())) return 'TBD';
    return dd.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function timeAgo(iso: string): string {
    const ms = Date.now() - new Date(iso).getTime();
    if (!isFinite(ms) || ms < 0) return 'recent';
    const h = Math.floor(ms / 3600000);
    if (h < 1) return 'just now';
    if (h < 24) return `${h}h ago`;
    const dys = Math.floor(h / 24);
    return dys < 30 ? `${dys}d ago` : `${Math.floor(dys / 30)}mo ago`;
}

/** Days since the most recent article · null when none. */
function freshestDays(items: NewsArticle[]): number | null {
    let best = Infinity;
    for (const a of items) {
        const t = new Date(a.published_at).getTime();
        if (isFinite(t)) best = Math.min(best, (Date.now() - t) / 86_400_000);
    }
    return isFinite(best) ? Math.max(0, Math.floor(best)) : null;
}

export function ActivityCardGrid({ iso3, name }: ActivityCardGridProps) {
    const [openCard, setOpenCard] = useState<CardKind | null>(null);

    /* ── Launches ─────────────────────────────────────────────── */
    /* Each feed stamps its result with the iso3 / key it was fetched
     * for. The card treats data as loading whenever that stamp does not
     * match the current country · this avoids a synchronous reset-to-
     * undefined inside the effect (which triggers cascading renders). */
    const [launchState, setLaunchState] = useState<{ key: string; sats: UpcomingLaunch[] } | null>(null);
    useEffect(() => {
        let cancelled = false;
        fetchLaunches().then(d => {
            if (cancelled) return;
            const mine = (d?.results || []).filter(L => launchBelongsTo(L.locationCC, iso3));
            setLaunchState({ key: iso3, sats: mine });
        });
        return () => { cancelled = true; };
    }, [iso3]);
    const launchLoading = launchState?.key !== iso3;
    const myLaunches = launchLoading ? [] : launchState!.sats;
    const nextLaunch = myLaunches[0];

    /* ── On orbit · satcat fleet ──────────────────────────────────
     * Single source of truth shared with the Industry card and the
     * Compact tile · the live CelesTrak SATCAT count. The orbit split
     * below is tallied from the SAME fleet array, so LEO+MEO+GEO+HEO+UNK
     * always sums exactly to the displayed total (round-5 #3). */
    const [satState, setSatState] = useState<{ key: string; sats: SatcatEntry[]; payload: SatcatPayload | null } | null>(null);
    useEffect(() => {
        let cancelled = false;
        /* One country's slice, not the whole 2.8 MB census. */
        fetchSatcatCountry(iso3).then(d => {
            if (cancelled) return;
            setSatState({ key: iso3, sats: d?.byIso?.[iso3]?.sats ?? [], payload: d });
        });
        return () => { cancelled = true; };
    }, [iso3]);
    const orbitLoading = satState?.key !== iso3;
    const fleet = useMemo(() => (orbitLoading ? [] : satState!.sats), [orbitLoading, satState]);
    const satProvenance = orbitLoading ? '' : satcatProvenance(satState!.payload);
    const orbitStats = useMemo(() => {
        const tally: Record<string, number> = { LEO: 0, MEO: 0, GEO: 0, HEO: 0, UNK: 0 };
        let lo = Infinity, hi = -Infinity;
        for (const s of fleet) {
            tally[s.orbit] = (tally[s.orbit] ?? 0) + 1;
            const y = s.launch ? parseInt(s.launch.slice(0, 4)) : NaN;
            if (isFinite(y)) { if (y < lo) lo = y; if (y > hi) hi = y; }
        }
        return { tally, oldest: isFinite(lo) ? lo : null, newest: isFinite(hi) ? hi : null };
    }, [fleet]);

    /* ── News ─────────────────────────────────────────────────── */
    const [newsState, setNewsState] = useState<{ key: string; items: NewsArticle[]; fallback: boolean; failed?: boolean } | null>(null);
    useEffect(() => {
        let cancelled = false;
        const terms = spaceTermsFor(iso3, name);
        const qs = new URLSearchParams({ q: `${name} space`, terms: terms.join(';'), limit: '8' });
        /* This used to end `.catch(() => ({ results: [] }))` · a failure
         * FABRICATED a successful empty response. That is worse than a
         * blank section, because `stories.length` feeds `tempo` below:
         * a news outage could push a country from Periodic to DORMANT.
         * A claim about a country's space activity, derived from a
         * network error. The failure is carried now, and the two derived
         * readings refuse to draw a conclusion without the third feed. */
        fetch(`/api/space-news?${qs.toString()}`)
            .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
            .then(j => {
                if (cancelled) return;
                setNewsState({ key: iso3, items: ((j?.results) || []).slice(0, 8), fallback: !!j?.fallback, failed: false });
            })
            .catch(() => {
                if (cancelled) return;
                setNewsState({ key: iso3, items: [], fallback: false, failed: true });
            });
        return () => { cancelled = true; };
    }, [iso3, name]);
    const newsLoading = newsState?.key !== iso3;
    const stories = newsLoading ? [] : newsState!.items;
    const newsFallback = newsLoading ? false : newsState!.fallback;
    const newsFailed = newsLoading ? false : !!newsState!.failed;
    const newsAgeDays = freshestDays(stories);

    /* ── Tempo · qualitative read derived from the three feeds ── */
    const tempo = useMemo(() => {
        const l = myLaunches.length, p = fleet.length, n = stories.length;
        if (p >= 50 || l >= 3) return { label: 'Active', tone: 'emerald' as const };
        if (p > 0 || l > 0 || n > 0) return { label: 'Periodic', tone: 'amber' as const };
        /* Only three empty feeds make a country dormant. Two empty feeds
         * and one that never answered make an unknown. */
        if (newsFailed) return { label: 'Incomplete', tone: 'slate' as const };
        return { label: 'Dormant', tone: 'slate' as const };
    }, [myLaunches.length, fleet.length, stories.length, newsFailed]);
    const allEmpty = !launchLoading && !orbitLoading && !newsLoading && !newsFailed
        && myLaunches.length === 0 && fleet.length === 0 && stories.length === 0;
    const firstInOrbit = orbitStats.oldest;

    const loadingCaption = 'Loading…';

    return (
        <>
            <motion.div
                className="pv-cardgrid pv-cardgrid-2x2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.28 }}
            >
                {/* 1 · Launch cadence ──────────────────────────────── */}
                <IntelCard
                    accent="amber"
                    eyebrow="Launch cadence"
                    value={launchLoading ? '· · ·' : (myLaunches.length || '—')}
                    unit={launchLoading ? undefined : (myLaunches.length === 1 ? 'upcoming launch' : 'upcoming launches')}
                    caption={launchLoading ? loadingCaption
                        : nextLaunch
                            ? `Next · ${fmtLaunchDate(nextLaunch.net)} · ${nextLaunch.name}`
                            : 'No upcoming launches from national territory'}
                    disabled={!launchLoading && myLaunches.length === 0}
                    hint="→ View manifest"
                    onClick={() => setOpenCard('launches')}
                />

                {/* 2 · On orbit now ────────────────────────────────── */}
                <IntelCard
                    accent="sky"
                    eyebrow="On orbit now"
                    value={orbitLoading ? '· · ·' : (fleet.length ? fmtN(fleet.length) : '—')}
                    unit={orbitLoading ? undefined : (fleet.length === 1 ? 'payload' : 'payloads')}
                    caption={orbitLoading ? loadingCaption
                        : fleet.length
                            ? `${fmtN(fleet.length)} on orbit · ${satProvenance} · LEO ${orbitStats.tally.LEO} · MEO ${orbitStats.tally.MEO} · GEO ${orbitStats.tally.GEO}${orbitStats.oldest != null ? ` · oldest ${orbitStats.oldest}` : ''}`
                            : `No active payloads attributed · ${satProvenance}`}
                    disabled={!orbitLoading && fleet.length === 0}
                    hint="→ Launch-year history"
                    onClick={() => setOpenCard('orbit')}
                />

                {/* 3 · Recent coverage ───────────────────────────────
                 * Honest country framing (round-5 #2) · the card counts
                 * ONLY real country-matched stories. When the feed has no
                 * country-specific story (`newsFallback`), the value reads
                 * an honest em dash and the caption says so · we never
                 * present generic SpaceX / SpaceNews headlines as if they
                 * were national coverage. The overlay still offers the
                 * major space news, clearly separated under its own head. */}
                <IntelCard
                    accent="rose"
                    eyebrow="Recent coverage"
                    value={newsLoading ? '· · ·' : (newsFailed ? '—' : (newsFallback ? '—' : (stories.length || '—')))}
                    unit={newsLoading || newsFallback ? undefined : (stories.length === 1 ? 'story' : 'stories · 30d')}
                    caption={newsLoading ? loadingCaption
                        : newsFailed
                            ? 'The news feed could not be reached · this is not a reading of zero'
                        : newsFallback
                            ? `No recent ${name} space coverage indexed`
                            : stories.length
                                ? `${newsAgeDays != null ? `freshest ${newsAgeDays === 0 ? 'today' : `${newsAgeDays}d ago`} · ` : ''}${stories[0].title}`
                                : `No recent ${name} space coverage indexed`}
                    disabled={!newsLoading && stories.length === 0}
                    hint={newsFallback ? '→ Major space news' : '→ Read signals'}
                    onClick={() => setOpenCard('news')}
                />

                {/* 4 · Activity tempo ──────────────────────────────── */}
                <IntelCard
                    accent={tempo.tone}
                    eyebrow="Activity tempo"
                    value={(launchLoading || orbitLoading || newsLoading) ? '· · ·' : (allEmpty ? '—' : tempo.label)}
                    caption={(launchLoading || orbitLoading || newsLoading)
                        ? loadingCaption
                        : allEmpty
                            ? 'No launches, payloads or coverage in the window'
                            : `${myLaunches.length} launch${myLaunches.length === 1 ? '' : 'es'} · ${fmtN(fleet.length)} payload${fleet.length === 1 ? '' : 's'} · ${stories.length} stor${stories.length === 1 ? 'y' : 'ies'}${firstInOrbit != null ? ` · first in orbit ${firstInOrbit}` : ''}`}
                    disabled={allEmpty}
                    hint="→ View detail"
                    onClick={() => setOpenCard('orbit')}
                />
            </motion.div>

            {/* ── Drill-down overlays ───────────────────────────────── */}

            {openCard === 'launches' && myLaunches.length > 0 && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Activity · launch manifest"
                    title={`Upcoming launches · ${myLaunches.length}`}
                    width="wide"
                    onClose={() => setOpenCard(null)}
                    source="Launch Library 2 · The Space Devs"
                >
                    <LaunchManifest launches={myLaunches} />
                </DetailOverlay>
            )}

            {openCard === 'orbit' && fleet.length > 0 && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow="Activity · on-orbit history"
                    title={`Fleet by launch year · ${fmtN(fleet.length)} payloads`}
                    width="xwide"
                    onClose={() => setOpenCard(null)}
                    source="CelesTrak SATCAT"
                >
                    <OrbitHistory fleet={fleet} orbitStats={orbitStats} />
                </DetailOverlay>
            )}

            {openCard === 'news' && stories.length > 0 && (
                <DetailOverlay
                    iso3={iso3}
                    eyebrow={newsFallback ? 'Activity · major space news' : 'Activity · recent coverage'}
                    title={newsFallback ? 'Major space news' : `Coverage · ${name}`}
                    width="medium"
                    onClose={() => setOpenCard(null)}
                    source="Aggregated space-news feed"
                >
                    <NewsList stories={stories} fallback={newsFallback} name={name} />
                </DetailOverlay>
            )}
        </>
    );
}

/* ──────────────────────────────────────────────────────────────────
   Overlay bodies
   ────────────────────────────────────────────────────────────────── */

function LaunchManifest({ launches }: { launches: UpcomingLaunch[] }) {
    return (
        <div className="ev-launches">
            {launches.map((L, i) => (
                <div key={i} className="ev-launch">
                    <span className="ev-launch-date">{fmtLaunchDate(L.net)}</span>
                    <span className="ev-launch-main">
                        <span className="ev-launch-name">{L.name}</span>
                        <span className="ev-launch-sub">{[L.provider, L.location].filter(Boolean).join(' · ')}</span>
                    </span>
                    {L.status && <span className="ev-launch-st">{L.status}</span>}
                </div>
            ))}
        </div>
    );
}

/* Premium news overlay (round-5 #2) · honest country framing.
 *
 * When the feed returned REAL country-matched stories we list them as
 * the country's coverage. When it returned only generic majors
 * (`fallback`) we DO NOT disguise them as national coverage · we lead
 * with an explicit empty state ("No recent <country> space coverage
 * indexed") and present the generic items below, clearly separated
 * under a "Major space news" heading.
 *
 * Each item is a proper list card · thumbnail where the feed carries
 * one, headline, then a source · age footer with a live dot. */
function NewsItem({ a }: { a: NewsArticle }) {
    return (
        <a className="ev-news-card" href={a.url} target="_blank" rel="noopener noreferrer">
            {a.image_url && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                    className="ev-news-thumb"
                    src={a.image_url}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                />
            )}
            <span className="ev-news-body">
                <span className="ev-news-card-title">{a.title}</span>
                <span className="ev-news-card-meta">
                    {a.importance_tier === 'major' && <span className="ev-news-major">Major</span>}
                    <span className="ev-news-src">{a.source}</span>
                    <span className="ev-news-card-time"><b />{timeAgo(a.published_at)}</span>
                </span>
            </span>
        </a>
    );
}

function NewsList({ stories, fallback, name }: { stories: NewsArticle[]; fallback: boolean; name: string }) {
    if (fallback) {
        return (
            <div className="ev-news2">
                <div className="ev-news-empty">
                    <p className="ev-news-empty-title">No recent {name} space coverage indexed</p>
                    <p className="ev-news-empty-sub">
                        No {name}-specific story matched in the last 30 days. The major
                        space stories below are general coverage, not national reporting.
                    </p>
                </div>
                <div className="ev-news-sep" role="separator">
                    <span>Major space news</span>
                </div>
                <div className="ev-news-cards">
                    {stories.map(a => <NewsItem key={a.url} a={a} />)}
                </div>
            </div>
        );
    }
    return (
        <div className="ev-news2">
            <div className="ev-news-cards">
                {stories.map(a => <NewsItem key={a.url} a={a} />)}
            </div>
        </div>
    );
}

function OrbitHistory({ fleet, orbitStats }: {
    fleet: SatcatEntry[];
    orbitStats: { tally: Record<string, number>; oldest: number | null; newest: number | null };
}) {
    /* Launch-year histogram · the temporal lens on the fleet (vs the
     * Industry tab's catalogue browser). Bars per year from oldest to
     * newest so the country's launch tempo reads as a timeline. */
    const chartData = useMemo(() => {
        const buckets: Record<number, number> = {};
        for (const s of fleet) {
            const y = s.launch ? parseInt(s.launch.slice(0, 4)) : NaN;
            if (isFinite(y)) buckets[y] = (buckets[y] ?? 0) + 1;
        }
        const years = Object.keys(buckets).map(Number);
        if (years.length === 0) return [];
        const lo = Math.min(...years), hi = Math.max(...years);
        const out: Array<{ year: string; count: number }> = [];
        for (let y = lo; y <= hi; y++) out.push({ year: String(y), count: buckets[y] ?? 0 });
        return out;
    }, [fleet]);

    const peak = chartData.reduce((m, c) => (c.count > m.count ? c : m), { year: '—', count: 0 });

    return (
        <div className="pv-rows">
            <div className="pv-row ev-orbit-row-1">
                <div className="pv-c3 ev-orbit-stat">
                    <p className="pv-fact-eyebrow">On orbit</p>
                    <p className="ev-orbit-stat-v">{fmtN(fleet.length)}</p>
                    <p className="pv-fact-caption">active payloads catalogued</p>
                </div>
                <div className="pv-c3 ev-orbit-stat">
                    <p className="pv-fact-eyebrow">Orbit split</p>
                    <p className="ev-orbit-stat-v">{orbitStats.tally.LEO}<span className="ev-orbit-stat-u"> LEO</span></p>
                    <p className="pv-fact-caption">MEO {orbitStats.tally.MEO} · GEO {orbitStats.tally.GEO} · HEO {orbitStats.tally.HEO}</p>
                </div>
                <div className="pv-c3 ev-orbit-stat">
                    <p className="pv-fact-eyebrow">First in orbit</p>
                    <p className="ev-orbit-stat-v">{orbitStats.oldest ?? '—'}</p>
                    <p className="pv-fact-caption">newest {orbitStats.newest ?? '—'}</p>
                </div>
                <div className="pv-c3 ev-orbit-stat">
                    <p className="pv-fact-eyebrow">Peak year</p>
                    <p className="ev-orbit-stat-v">{peak.year}</p>
                    <p className="pv-fact-caption">{peak.count} payload{peak.count === 1 ? '' : 's'} launched</p>
                </div>
            </div>
            {chartData.length > 0 && (
                <div className="pv-row">
                    <div className="pv-c12 ev-orbit-chart-wrap">
                        <p className="pv-bulletlist-title ev-orbit-chart-title">
                            Active payloads by launch year
                        </p>
                        <div className="ev-orbit-chart">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData} margin={{ top: 6, right: 10, left: 0, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E6EC" />
                                    <XAxis dataKey="year" axisLine={false} tickLine={false}
                                        tick={{ fontSize: 10, fill: '#6F7787' }} interval="preserveStartEnd" minTickGap={20} />
                                    <YAxis axisLine={false} tickLine={false}
                                        tick={{ fontSize: 10, fill: '#A9B0BC' }} width={28} allowDecimals={false} />
                                    <Tooltip
                                        cursor={{ fill: 'rgba(45, 108, 168, 0.08)' }}
                                        contentStyle={{ background: '#FFFFFF', border: '1px solid #E3E6EC', borderRadius: 6, fontSize: 11, padding: '6px 10px' }}
                                        labelStyle={{ fontWeight: 700, color: '#0B111E' }}
                                        formatter={(v) => { const n = Number(v); return [`${n} payload${n === 1 ? '' : 's'}`, '']; }}
                                    />
                                    <Bar dataKey="count" fill="#2D6CA8" radius={[3, 3, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
